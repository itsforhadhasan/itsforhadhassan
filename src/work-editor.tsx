import {useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {PhotoTools, VideoEditor, asset, online, photoTypes} from './media-editor';
import {YouTubeInput, youtubeId} from './youtube';
import {WorkLink} from './project-videos';
import {salonKeys, type Portfolio, type PortfolioProject, type Folder, type WorkRef, type WorkLibrary} from './portfolio';
import {library, matches, folderTitle, normalizedVideos, removeRef, restoreRef, videos} from './work-library';

type DialogState={type:'video'|'link'|'category'; item?:WorkRef; rename?:string};
type Props={
  project:PortfolioProject; page:Portfolio;
  change:(part:Partial<PortfolioProject>,page?:Partial<Portfolio>)=>void;
  upload:(files:File[],category:string)=>void;
  openVideo:boolean; clearOpen:()=>void;
};
const folders:Folder[]=['images','videos'];

function Popup({title,children,close}:{title:string;children:ReactNode;close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const node=ref.current!;
    node.showModal();
    node.querySelector('input')?.focus();
    return ()=>node.close();
  },[]);
  return <dialog ref={ref} className="crop-dialog video-dialog work-popup" onCancel={close} aria-label={title}>
    <div className="row spread"><h2>{title}</h2><button onClick={close}>Cancel</button></div>
    {children}
  </dialog>;
}

export function WorkEditor({project:p,page,change,upload,openVideo,clearOpen}:Props){
  const {removed,salon}=page;
  const isSalon=p.illustration==='amar-salon';
  const work=library(p,removed.posts);
  const [folder,setFolder]=useState<Folder|'all'>('all');
  const [category,setCategory]=useState('');
  const [popup,setPopup]=useState<DialogState|null>(openVideo?{type:'video'}:null);
  const [label,setLabel]=useState('');
  const [href,setHref]=useState('');
  const [target,setTarget]=useState<Folder>('images');
  const [group,setGroup]=useState('');
  const [error,setError]=useState('');
  const active=folder==='all'?'images':folder;
  const types=work[active]||[];
  const list=videos(p);
  const links=p.links||[];
  const all=work.entries;
  const visible=all.filter(item=>matches(item,folder,category));
  const edit=popup?.item;
  const close=()=>{setPopup(null);setError('');clearOpen()};
  function switchTo(f:Folder|'all',name=''){setFolder(f);setCategory(name)}
  function open(state:DialogState){
    const f=state.item?.folder || (state.type==='video'?'videos':active);
    const old=state.item?.kind==='link'?links[state.item.index]:undefined;
    setTarget(f);
    setGroup(state.item?.category??(f===active?category:''));
    setLabel(state.rename||old?.label||'');
    setHref(old?.href||'');
    setError('');
    setPopup(state);
  }
  function save(next:WorkLibrary,part:Partial<PortfolioProject>={},rest:Partial<Portfolio>={}){
    change({work:next,...normalizedVideos(p),...part},rest);
  }
  // Offer categories from the other folder without creating any until one is used.
  function categoryOptions(f:Folder) {
    const own=work[f]||[];
    const other=work[f==='images'?'videos':'images']||[];
    const keys=new Set(own.map(name=>name.normalize('NFC').toLowerCase()));
    const shared=own.length<50?other.filter(name=>!keys.has(name.normalize('NFC').toLowerCase())):[];
    return <>
      {own.map(name=><option key={name}>{name}</option>)}
      {shared.length>0&&<optgroup label={f==='images'?'From Videos':'From Images'}>
        {shared.map(name=><option key={name}>{name}</option>)}
      </optgroup>}
    </>;
  }
  function withCategory(f:Folder,name:string) {
    const names=work[f]||[];
    return name&&!names.includes(name)?[...names,name]:names;
  }
  function applyItem(ref:WorkRef,part:Partial<PortfolioProject>){
    const entries=edit ? all.map(item=>item.kind===edit.kind&&item.index===edit.index?ref:item) : [...all,ref];
    save({...work,[ref.folder]:withCategory(ref.folder,ref.category),entries},part);
    if(folder!=='all' && !matches(ref,folder,category)) switchTo(ref.folder,ref.category);
    if(!edit) requestAnimationFrame(()=>document.querySelector('#project-media .work-cell:last-of-type')?.scrollIntoView({block:'nearest'}));
    close();
  }
  function applyVideo(value:string){
    if(list.some((id,i)=>id===value&&i!==edit?.index))return setError('This video is already in the project.');
    const next=[...list];
    const index=edit?.index??next.length;
    next[index]=value;
    applyItem({kind:'video',index,folder:'videos',category:group},{video:next[0],extraVideos:next.slice(1),videoRemoved:false});
  }
  function applyLink(){
    let url:URL;
    try {url=new URL(href.trim())} catch {return setError('Enter a full HTTPS link.')}
    if(url.protocol!=='https:'||url.username||url.password||url.href.length>1500) return setError('Use a public HTTPS link without a username or password.');
    const next=[...links];
    const index=edit?.index??next.length;
    next[index]={href:url.href,label:label.trim()||url.hostname.slice(0,80)};
    applyItem({kind:'link',index,folder:target,category:group},{links:next});
  }
  function applyCategory(){
    const name=label.trim();
    const old=popup?.rename;
    if(!name||types.some(v=>v!==old&&v.toLowerCase()===name.toLowerCase()))return setError('Choose a unique category name.');
    const entries=all.map(ref=>ref.folder===active&&ref.category===old?{...ref,category:name}:ref);
    save({...work,[active]:old?types.map(v=>v===old?name:v):[...types,name],entries});
    switchTo(active,name);
    close();
  }
  function removeCategory(){
    if(!confirm('Remove this category? Its work will stay in '+folderTitle(active)+' without a category.'))return;
    save({...work,[active]:types.filter(v=>v!==category),entries:all.map(ref=>matches(ref,active,category)?{...ref,category:''}:ref)});
    setCategory('');
  }
  function post(index:number,id:string,hide:boolean){
    const next=hide?removeRef(work,all.find(v=>v.kind==='post'&&v.index===index)!):
      removed.posts[index]?restoreRef(work,'post',index,index<5?'Product posts':'Memes'):work;
    save(next,{},{
      salon:salon.map((prev,n)=>n===index?id:prev),
      removed:{...removed,posts:removed.posts.map((prev,n)=>n===index?hide:prev)}
    });
  }
  function remove(item:WorkRef){
    const i=item.index;
    const next=removeRef(work,item);
    if(item.kind==='post')post(i,salon[i],true);
    if(item.kind==='image'){
      save(next,{images:p.images.filter((_,n)=>i!==n),memeImages:[],
        removedImages:[{id:p.images[i],index:i},...p.removedImages].slice(0,10)});
    }
    if(item.kind==='link') save(next,{links:links.filter((_,n)=>i!==n)});
    if(item.kind==='video'){
      const left=list.filter((_,n)=>i!==n);
      save(next,{video:left[0]||list[i],videoRemoved:!left.length,extraVideos:left.slice(1)});
    }
  }
  function replacePhoto(item:WorkRef,id:string){
    const i=item.index;
    if(item.kind==='post')return post(i,id,false);
    save(work,{images:p.images.map((prev,n)=>i===n?id:prev),memeImages:[],
      removedImages:p.removedImages.filter(v=>v.id!==id)});
  }
  function assign(ref:WorkRef,value:string){
    save({...work,[ref.folder]:withCategory(ref.folder,value),entries:all.map(v=>v===ref?{...v,category:value}:v)});
  }
  const limit=all.length>=500;
  function actions(tile=false) {
    return <div className={'media-actions'+(tile?' add-tile':'')}>
      {tile&&<strong>＋ Add work</strong>}
      {folder!=='videos' && <label className="btn file"><span aria-hidden="true">＋</span>Add images
        <input type="file" multiple accept={photoTypes} disabled={limit} onChange={e=>{
          const files=Array.from(e.target.files||[]);e.target.value='';if(files.length)upload(files,category);
        }}/></label>}
      {folder!=='images' && <button disabled={limit} onClick={()=>open({type:'video'})}><span aria-hidden="true">▷</span> Add video</button>}
      <button id={tile?undefined:'add-client-link'} disabled={limit} onClick={()=>open({type:'link'})}><span aria-hidden="true">↗</span> Add link</button>
    </div>;
  }
  function cell(ref:WorkRef){
    const {kind,index:i}=ref;
    const image=kind==='image'||kind==='post';
    const src=kind==='post'?(salon[i]?asset(salon[i]):'../amar-salon/'+salonKeys[i]+'.webp'):kind==='image'?asset(p.images[i]):'';
    const video=kind==='video'?list[i]:'';
    const link=kind==='link'?links[i]:null;
    const title=kind==='post'?(i<5?'Product post '+(i+1):'Meme '+(i-4)):
      kind==='image'?'Image '+(i+1):link?.label|| (kind==='link'?'Link':'Video')+' '+(i+1);
    return <article className="work-cell" key={kind+i}>
      <strong title={title}>{title}</strong>
      {image?<a className="work-thumb" href={src} target="_blank" rel="noreferrer"><img alt={title} src={src}/></a>:
        <WorkLink video={video} href={link?.href}/>}
      <select aria-label={'Category for '+title} value={ref.category} onChange={e=>assign(ref,e.target.value)}>
        <option value="">{folderTitle(ref.folder)} · No category</option>
        {categoryOptions(ref.folder)}
      </select>
      {image?<PhotoTools label={title} src={src} change={id=>replacePhoto(ref,id)}/>:
        <button onClick={()=>open({type:kind==='link'?'link':'video',item:ref})}>Replace {kind}</button>}
      {kind==='image'&&<button onClick={()=>save({...work,cover:work.cover===i?-1:i})}>
        {work.cover===i?'Reset cover':'Set cover'}</button>}
      {kind==='post'&&salon[i]&&<button onClick={()=>post(i,'',false)}>Use original</button>}
      <button className="remove-media" aria-label={'Remove '+title} onClick={()=>remove(ref)}>Remove</button>
    </article>;
  }
  const removedPosts=isSalon?salonKeys.map((_,i)=>i).filter(i=>removed.posts[i]):[];
  const removedVideo=p.videoRemoved && p.video && !list.length;
  return <section className="panel client-work" id="project-media">
    <div className="row spread"><h2>Client work</h2>{actions()}</div>
    <p>Add work here. Your project cover stays the same unless you choose Set cover.</p>
    <div className="work-folders">
      <button aria-pressed={folder==='all'} onClick={()=>switchTo('all')}>All work <span>{all.length}</span></button>
      {folders.map(f=><button key={f} aria-pressed={folder===f} onClick={()=>{
        if(!work[f])save({...work,[f]:[]});
        switchTo(f);
      }}>
        <svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M2 5h8l2 3h10v12H2z M2 11h20"/></svg>
        {work[f]?folderTitle(f):'Create '+folderTitle(f)+' folder'} <span>{all.filter(item=>item.folder===f).length}</span>
      </button>)}
    </div>
    {folder!=='all'&&<div className="work-groups">
      <button aria-pressed={!category} onClick={()=>setCategory('')}>All {folder}</button>
      {types.map(name=><button key={name} aria-pressed={name===category} onClick={()=>setCategory(name)}>{name}</button>)}
      <button disabled={types.length>=50} onClick={()=>open({type:'category'})}>＋ Add category</button>
      {category && <>
        <button onClick={()=>open({type:'category',rename:category})}>Rename category</button>
        <button className="danger" onClick={removeCategory}>Remove category</button>
      </>}
      {!all.some(v=>v.folder===folder) && !types.length &&
        <button className="danger" onClick={()=>{save({...work,[folder]:null});switchTo('all')}}>Remove empty folder</button>}
    </div>}
    {folder==='all'&&<small>Open Images or Videos to create and manage categories.</small>}
    {limit&&<p role="alert">This project has 500 items. Remove one to add another.</p>}
    <div className="gallery work-grid">{visible.map(cell)}{!limit&&actions(true)}</div>
    {(removedPosts.length>0||p.removedImages.length>0||removedVideo)&&<details className="work-restore">
      <summary>Removed work</summary>
      {removedPosts.map(i=><div className="row original-img" key={i}>
        <img alt="" src={salon[i]?asset(salon[i]):'../amar-salon/'+salonKeys[i]+'.webp'}/>
        <button disabled={limit} onClick={()=>{post(i,salon[i],false);switchTo('all')}}>Restore {i<5?'product post '+(i+1):'meme '+(i-4)}</button>
      </div>)}
      {p.removedImages.map(({id,index},n)=><div className="row original-img" key={n}>
        <img alt="" src={asset(id)}/>
        <button disabled={limit} onClick={()=>{
          const pos=Math.min(index,p.images.length);
          const images=[...p.images];images.splice(pos,0,id);
          save(restoreRef(work,'image',pos),{images,removedImages:p.removedImages.filter((_,k)=>k!==n)});
          switchTo('all');
        }}>Restore photo</button>
      </div>)}
      {removedVideo&&<button disabled={limit} onClick={()=>{
        save({...work,videos:work.videos||[],entries:[...all,{kind:'video',index:0,category:'',folder:'videos'}]},{videoRemoved:false});
        switchTo('all');
      }}>Restore video</button>}
    </details>}
    {!online&&<details className="work-restore"><summary>Local MP4 tools</summary>
      <VideoEditor key={list[0]} id={list[0]||''} removed={false}
        toggle={()=>{const ref=all.find(r=>r.kind==='video'&&r.index===0);if(ref)remove(ref)}}
        change={video=>{
          if(list.length)save(work,{video,videoRemoved:false});
          else save({...work,videos:work.videos||[],entries:[...all,{kind:'video',index:0,folder:'videos',category:''}]},{video,videoRemoved:false});
        }}/>
    </details>}
    {popup && <Popup title={popup.type==='category'?(popup.rename?'Rename category':'Add category'):(edit?'Replace ':'Add ')+popup.type} close={close}>
      {popup.type==='category'?<form onSubmit={e=>{e.preventDefault();applyCategory()}}>
        <label>Category name<input required maxLength={60} value={label} placeholder={folder==='videos'?'Reels':'Campaigns'} onChange={e=>setLabel(e.target.value)}/></label>
        <button className="primary">Save category</button>
      </form>:<>
        {popup.type==='link' && <>
          <label>Link text (optional)<input value={label} placeholder="View campaign" maxLength={80} onChange={e=>setLabel(e.target.value)}/></label>
          <label>Work URL<input type="url" value={href} placeholder="https://" onChange={e=>setHref(e.target.value)}/></label>
          <label>Folder<select value={target} onChange={e=>{setTarget(e.target.value as Folder);setGroup('')}}>
            {folders.map(f=><option key={f} value={f}>{folderTitle(f)}</option>)}
          </select></label>
        </>}
        <label>Category<select value={group} onChange={e=>setGroup(e.target.value)}>
          <option value="">No category</option>
          {categoryOptions(popup.type==='video'?'videos':target)}
        </select></label>
        {popup.type==='video'?<YouTubeInput current={edit?youtubeId(list[edit.index]):''} apply={applyVideo}/>:
          <button className="primary" onClick={applyLink}>Save link</button>}
      </>}
      {error && <p role="alert" className="alert">{error}</p>}
    </Popup>}
  </section>;
}
