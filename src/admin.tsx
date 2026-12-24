import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { initial, offline, salonKeys, salonPreview, type Portfolio, type PortfolioProject } from './portfolio';
import portrait from './professional-portrait.jpg';
import probin from './probin-nibash.png';
import health from './health-chain-logo.png';
import { online, Removal, MediaBusy, PhotoTools, VideoEditor, originalCover, asset, photoTypes as imageTypes, request } from './media-editor';
import { AccountSettings, Login } from './account';
import { Storage, TransferBar, verifyLive } from './publishing';
import { youtubeId, youtubeCover } from './youtube';
import {ProjectVideos, VideoDialog, type VideoTarget} from './project-videos';
import './admin.css';

type EditorState = {
  publicHash?:string; published: Portfolio; draft: Portfolio | null; revision: number;
  saved: string | null; history: {id: number; stamp: string}[];
};
const icons = {
  Projects: 'M3 5h7l2 3h9v12H3z M3 11h18',
  'Photos & video': 'M3 4h18v16H3z M3 16l6-6 4 4 3-3 5 5 M16 8h.01',
  'Profile & CV': 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21a8 7 0 0 1 16 0',
  Experience: 'M3 7h18v13H3z M8 7V4h8v3 M3 12q9 3 18 0 M12 12v3',
  'About & skills': 'M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6 M9 16h5',
  Contact: 'M3 5h18v14H3z M3 6l9 7 9-7',
  'Storage & sync': 'M3 5h18v6H3z M3 14h18v6H3z M6 8h3 M6 17h3',
  Account: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  History: 'M3 5v5h5 M3 10a9 9 0 1 1 2 8 M12 7v6l3 2',
};
type Section = keyof typeof icons;
const empty: PortfolioProject = {name:'', category:'', href:'', linkText:'View project', description:'', technologies:[], images:[], illustration:'custom', video:'', visible:true, videoRemoved:false, coverRemoved:false, removedImages:[]};
const date = (stamp: string) => new Date(stamp).toLocaleString('en-GB', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
const errorText = (err: unknown) => err instanceof Error ? err.message : 'Try again.';
function Field({label, value, change, rows, hint, placeholder}: {
  label:string; value:string; change:(value:string)=>void; rows?:number; hint?:string; placeholder?:string
}) {
  const props = {value, placeholder, onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>change(e.target.value)};
  return <label className={rows ? 'wide' : ''}>{label}{rows ? <textarea rows={rows} {...props}/> : <input {...props}/>}{hint && <small>{hint}</small>}</label>;
}

function Upload({label, onFiles, multiple, pdf}: {label:string; onFiles:(files:File[])=>void; multiple?:boolean; pdf?:boolean}) {
  return <label className="btn file">{multiple && <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={icons['Photos & video']}/></svg>}{label}
    <input type="file" accept={pdf ? 'application/pdf' : imageTypes} multiple={multiple}
      onChange={e=>{ const files = Array.from(e.target.files ?? []); e.target.value=''; if(files.length) onFiles(files); }} />
  </label>;
}

function thumbnail(project: PortfolioProject, salon?:string[], removedPosts:boolean[]=[]) {
  if (project.images.length) return asset(project.images[0]);
  if(!project.videoRemoved && youtubeId(project.video)) return youtubeCover(youtubeId(project.video));
  if(project.coverRemoved) return;
  switch (project.illustration) {
    case 'amar-salon': {
      const i=salonPreview(removedPosts)[0];
      if(i===undefined) return;
      return salon?.[i]?asset(salon[i]):'../amar-salon/'+salonKeys[i]+'.webp';
    }
    case 'victory-day': return '../sinodtech-victory-day.jpg';
    case 'probin-logo': return probin;
    case 'health-chain-logo': return health;
  }
}

function Preview({page, close}: {page:Portfolio; close:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const iframe = useRef<HTMLIFrameElement>(null);
  const [mobile, setMobile] = useState(false);
  const send = () => iframe.current?.contentWindow?.postMessage({type:'draft',page},offline?'*':location.origin);
  useLayoutEffect(()=>{
    const receive = (e:MessageEvent) => {
      if((e.origin === location.origin || (offline && e.origin==='null')) && e.source === iframe.current?.contentWindow && e.data?.type === 'ready')
        send();
    };
    window.addEventListener('message',receive);
    dialog.current?.showModal();
    return ()=>window.removeEventListener('message',receive);
  },[page]);
  return <dialog ref={dialog} onCancel={close} className="viewer">
    <div className="row"><strong>Draft preview</strong><button onClick={()=>setMobile(!mobile)}>{mobile ? 'Desktop view' : 'Phone view'}</button>
      <button className="primary" onClick={close}>Close ×</button></div>
    <iframe ref={iframe} onLoad={()=>{if(!offline || iframe.current?.contentDocument?.URL==='about:srcdoc')send()}} srcDoc={offline?document.getElementById('offline-site')?.textContent||undefined:undefined} title="Portfolio preview" className={mobile ? 'mobile' : ''} src={offline?'./index.html?preview':'/?preview'} />
  </dialog>;
}

function Editor({start, user = ''}: {start:EditorState; user?:string}) {
  const [username,setUsername] = useState(user);
  const [state, setState] = useState(start);
  const [page, setPage] = useState(start.draft ?? start.published);
  const [section, setSection] = useState<Section>('Photos & video');
  const [index, setIndex] = useState<number|null>(null);
  const [message,setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [videoTarget,setVideoTarget] = useState<VideoTarget|null>(null);
  const [preview,setPreview] = useState(false);
  const {projects,profile,job,about,skillGroups,contacts,film,salon,removed} = page;
  const project = index !== null ? projects[index] : null;
  const dirty = JSON.stringify(page) !== JSON.stringify(state.draft ?? state.published);
  const changed = JSON.stringify(page) !== JSON.stringify(state.published);
  const set = (changes: Partial<Portfolio>) => {
    setPage({...page, ...changes}); setMessage(''); setError('');
  };
  const update = (i:number, changes:Partial<PortfolioProject>) =>
    set({projects:projects.map((p,n)=>n===i ? {...p,...changes} : p)});
  const navigate = (area:Section, i:number|null = null) => {
    setSection(area); setIndex(i); setError(''); setMessage(''); window.scrollTo(0,0);
  };
  function move(i:number,delta:number) {
    const items=[...projects];
    items.splice(i+delta,0,...items.splice(i,1)); set({projects:items});
  }
  useEffect(()=>{
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true};
    if(dirty) window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty]);
  async function run(work:()=>Promise<void>) {
    if(busy) return;
    setBusy(true); setError(''); setMessage('');
    try { await work(); } catch(e) {setError(errorText(e));} finally {setBusy(false);}
  }
  function save(action:'draft'|'publish'|'discard') {
    if(offline && action==='discard'){setPage(start.published);setIndex(null);setMessage('');setError('');return;}
    if(action==='publish' && !confirm(online?'Publish to your public site? Public text, images, CV and video links can remain in GitHub history even after removal.':'Update the portfolio on this computer? The live website will stay the same.')) return;
    if(action==='discard' && !confirm('Discard all draft changes and return to the last published version?')) return;
    void run(async()=>{
      const next = await request<EditorState>('save',{action, revision:state.revision, page});
      setState(next); setPage(next.draft ?? next.published);
      if(action==='discard') setIndex(null);
      if(action==='publish' && online) {
        setMessage('Checking the public site…');
        try { await verifyLive(next); } catch (err) { setMessage('Not verified'); throw err; }
        setMessage('Live verified · Version '+next.history[0].id);
      } else setMessage(action==='draft'?'Draft saved':action==='publish'?'Updated locally':'Draft discarded');
    });
  }
  function upload(files:File[], target:'cv'|'gallery', slot=index) {
    void run(async()=>{
      const project=slot===null ? null : projects[slot];
      if(target==='gallery' && project && files.length + project.images.length > 10) throw new Error('Choose up to 10 images per project.');
      const ids:string[]=[];
      for (const file of files) {
        if((target==='cv'||!online) && file.size > 6*1024*1024) throw new Error('Choose a file up to 6 MB.');
        if(target==='cv' ? file.type!=='application/pdf' : !imageTypes.split(',').includes(file.type)) throw new Error(target==='cv' ? 'Choose a PDF file.' : 'Choose a JPG, PNG or WebP photo.');
        const {id}=await request<{id:string}>('upload',file);
        if(!offline && id.endsWith('.pdf') !== (target==='cv')) throw new Error('Check the file type.');
        ids.push(id);
      }
      if (target==='gallery' && project && slot!==null) {
        const images=[...new Set([...project.images,...ids])];
        update(slot,{images,removedImages:project.removedImages.filter(x=>!ids.includes(x.id))});
        if (index!==slot) showMedia(slot);
        setMessage(images.length===project.images.length?'Already in this gallery':'Images added · Not published');
      }
      else if(target!=='gallery') set({profile:{...profile,[target]:ids[0]},removed:{...removed,cv:false}});
    });
  }
  function fields(part:'profile'|'job'|'about', schema:[string,string,number?,string?][]) {
    const values:Record<string,string>=page[part];
    return schema.map(([key,label,rows,hint])=><Field key={key} label={label} hint={hint} rows={rows} value={values[key]}
      change={value=>set({[part]:{...values,[key]:value}})}/>);
  }
  function toggle(key:'photo'|'cv'|'video'|'poster') {
    set({removed:{...removed,[key]:!removed[key]}});
  }
  const profilePhoto=<div className="panel row media">
    {!removed.photo && <img src={profile.photo ? asset(profile.photo):portrait} alt="Profile" />}
    <div><h2>Profile photo</h2><p>{removed.photo?'Removed from the page.':online?'JPG, PNG or WebP · Automatic WebP optimization':'JPG, PNG or WebP · Up to 6 MB'}</p></div>
    <PhotoTools label="profile photo" src={profile.photo?asset(profile.photo):portrait} ratio={1} removed={removed.photo}
      change={photo=>set({profile:{...profile,photo},removed:{...removed,photo:false}})} replaceLabel={removed.photo?'Add photo':'Change photo'}/>
    {profile.photo && !removed.photo && <button onClick={()=>set({profile:{...profile,photo:''}})}>Use original</button>}
    <Removal label="photo" removed={removed.photo} toggle={()=>toggle('photo')}/>
  </div>;
  const poster=removed.poster ? '' : film.poster ? asset(film.poster) : film.video ? '' : originalCover;
  const setPoster=(poster:string)=>set({film:{...film,poster},removed:{...removed,poster:false}});
  function mediaActions(p:PortfolioProject,i:number) {
    const full=p.video && !p.videoRemoved && p.extraVideos?.length===9;
    return <div className="media-actions">
      {p.images.length<10 ? <Upload label="Add images" multiple onFiles={files=>upload(files,'gallery',i)}/> : <button disabled>10/10 images</button>}
      <button disabled={!!full} onClick={()=>setVideoTarget({project:i})}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="2" y="5" width="14" height="14" rx="2"/><path d="m16 10 6-4v12l-6-4Z"/></svg>
        {full?'10/10 videos':'Add video'}
      </button>
    </div>;
  }
  function showMedia(i:number) {
    navigate('Projects',i);
    requestAnimationFrame(()=>{
      const panel=document.getElementById('project-media');
      const header=document.querySelector('header');
      if(header) panel?.style.setProperty('--editor-top',(header.offsetHeight+12)+'px');
      panel?.scrollIntoView();
    });
  }
  function editProject(p: PortfolioProject,i:number) {
    const isSalon=p.illustration==='amar-salon';
    const change=(values:Partial<PortfolioProject>)=>{
      if(values.images && p.memeImages){
        const keep=new Set([...values.images,...(values.removedImages??p.removedImages).map(item=>item.id)]);
        values.memeImages=(values.memeImages??p.memeImages).filter(id=>keep.has(id));
      }
      update(i,values);
    };
    return <>
      <div className="panel" id="project-media">
        <div className="row spread">
          <h2>{isSalon?'Amar Salon posts':'Project media'}</h2>
          {mediaActions(p,i)}
        </div>
        <p>{isSalon?'Add a product post or meme. ':''}Choose images or paste a video link. YouTube Unlisted works too.</p>
        <h3 className="gallery-heading">{isSalon?'Added images':'Images'} · {p.images.length}/10</h3>
        <p>The first photo is the cover. {online?'Photos are optimized before upload.':'Use JPG, PNG or WebP files up to 6 MB each.'}</p>
        {!p.images.length && p.illustration!=='custom' && <div className="row original-img">
          {thumbnail(p,salon,removed.posts) && <img src={thumbnail(p,salon,removed.posts)} alt={p.name}/>}
          {p.illustration!=='amar-salon' && thumbnail(p) &&
            <PhotoTools label="project cover" src={thumbnail(p)!} change={id=>change({images:[id],removedImages:p.removedImages.filter(x=>x.id!==id)})}/>}
          <Removal label="cover" removed={p.coverRemoved} toggle={()=>change({coverRemoved:!p.coverRemoved})}/>
        </div>}
        <div className="gallery">{p.images.map((id,n)=><div key={id}>
          <img src={asset(id)} alt={'Photo '+(n+1)} />
          {isSalon && <select aria-label={'Post type for photo '+(n+1)} value={p.memeImages?.includes(id)?'meme':'product'}
            onChange={e=>change({memeImages:e.target.value==='meme'?[...(p.memeImages||[]),id]:p.memeImages?.filter(v=>v!==id)})}>
            <option value="product">Product post</option><option value="meme">Meme</option>
          </select>}
          <PhotoTools label={'photo '+(n+1)} src={asset(id)} change={next=>change({
            images:[...new Set(p.images.map((image,k)=>n===k?next:image))],
            removedImages:p.removedImages.filter(x=>x.id!==next),
            ...(isSalon && p.memeImages ? {memeImages:[...new Set(p.memeImages.map(v=>v===id?next:v))]} : {})
          })}/>
          <button disabled={!n} onClick={()=>change({images:[id,...p.images.filter(x=>x!==id)]})}>{n ? 'Set cover' : 'Cover'}</button>
          <button className="remove-media" aria-label={'Remove photo '+(n+1)} onClick={()=>change({
            images:p.images.filter(x=>x!==id),
            removedImages:[{id,index:n},...p.removedImages].slice(0,10),
            coverRemoved:p.images.length===1 || p.coverRemoved,
          })}>Remove</button>
        </div>)}</div>
        {!!p.removedImages.length && <div className="restore-list">
          <strong>Removed photos</strong>
          <small>{p.images.length>=10?'Remove a photo to make space before restoring.':'Restore any of the last ten photos you removed.'}</small>
          {p.removedImages.map(({id,index:position})=><div className="row original-img" key={id}>
            <img alt="Removed photo" src={asset(id)}/>
            <Removal label="photo" removed disabled={p.images.length>=10} toggle={()=>{
              const images=[...p.images];images.splice(position,0,id);
              change({images,removedImages:p.removedImages.filter(x=>x.id!==id)});
            }}/>
          </div>)}
        </div>}
        {isSalon && <section className="original-posts">
        <h3 className="gallery-heading">Original posts</h3>
        <div className="gallery">{salonKeys.map((key,k)=>{
          const src=salon[k]?asset(salon[k]):'../amar-salon/'+key+'.webp';
          const hidden=removed.posts[k];
          const show=(value:boolean)=>({...removed,posts:removed.posts.map((prev,n)=>n===k?!value:prev)});
          const updatePost=(id:string)=>set({salon:salon.map((prev,n)=>n===k?id:prev),removed:show(true)});
          return <div key={key}>
            <strong>{k<5?'Product post '+(k+1):'Meme '+(k-4)}</strong>
            {hidden ? <span className="removed-post">Removed</span> : <img src={src} alt={key}/>}
            <PhotoTools label={key.toUpperCase()} src={src} ratio={1} removed={hidden} replaceLabel={hidden?"Add photo":"Replace"} change={updatePost}/>
            <Removal label="post" removed={hidden} toggle={()=>set({removed:show(hidden)})}/>
            {salon[k] && !hidden && <button onClick={()=>updatePost('')}>Use original</button>}
          </div>
        })}</div>
        </section>}
      </div>
      <ProjectVideos project={p} change={change} replace={replace=>setVideoTarget({project:i,replace})}/>
      <div className="panel form">
        <Field label="Project name" value={p.name} change={name=>change({name})} />
        <Field label="Category" placeholder="Social media design" value={p.category} change={category=>change({category})} />
        <Field label="Description (optional with a link)" rows={4} value={p.description} change={description=>change({description})}/>
        <div className="wide"><h2>Work links</h2><p>Use a project name and a link instead of uploading files. Check that visitors can open your links.</p></div>
        <Field label="Main project link (optional)" value={p.href} placeholder="https://" change={href=>change({href:href.trim()})}/>
        <Field label="Link text" value={p.linkText} change={linkText=>change({linkText})}/>
        {(p.links||[]).map((link,n)=>{
          const replace=(part:Partial<typeof link>)=>change({links:p.links!.map((v,k)=>k===n?{...v,...part}:v)});
          return <div className="wide extra-link" key={n}>
            <Field label={'Button label '+(n+1)} value={link.label} change={label=>replace({label})} placeholder="View design"/>
            <Field label={'Work URL '+(n+1)} value={link.href} change={href=>replace({href:href.trim()})} placeholder="https://"/>
            <button className="danger" onClick={()=>change({links:p.links!.filter((_,k)=>k!==n)})}>Remove link</button>
          </div>
        })}
        <div className="wide row spread">
          <button disabled={(p.links?.length||0)>=10} onClick={()=>change({links:[...(p.links||[]),{label:'',href:''}]})}>＋ Add work link</button>
          {p.href.startsWith('https://') && <a href={p.href} target="_blank" rel="noreferrer">Test main link ↗</a>}
        </div>
        <label className="wide">Tools and skills<input key={'tags'+i+state.revision} defaultValue={p.technologies.join(', ')} placeholder="Figma, Photoshop, Copywriting"
          onChange={e=>change({technologies:[...new Set(e.target.value.split(',').map(s=>s.trim()).filter(Boolean))]})}/>
          <small>Separate items with commas.</small></label>
        <label className="row toggle"><input type="checkbox" checked={p.visible} onChange={()=>change({visible:!p.visible})} /> Show in projects</label>
      </div>
      <div className="row spread"><button className="danger" onClick={()=>{
        if(confirm('Remove this project from the draft?')){set({projects:projects.filter((_,n)=>n!==i)});navigate('Projects');}
      }}>Remove project</button><button onClick={()=>navigate('Projects')}>Back to projects</button></div>
    </>;
  }
  const tabs=(Object.keys(icons) as Section[]).filter(t=>online || (t!=='Account' && t!=='Storage & sync'));
  const status=dirty ? 'Unsaved changes' : state.saved ? 'Draft saved · '+date(state.saved) : online?'Version '+state.history[0].id:'Up to date';
  return <MediaBusy.Provider value={setBusy}><div className="shell">
    <aside inert={busy}>
      <a className="brand" href="/" target="_blank" rel="noreferrer">forhad<span>.</span></a>
      <p className="kicker">Portfolio editor</p>
      <nav aria-label="Edit sections">{tabs.map(tab=><button key={tab} aria-current={section===tab?'page':undefined} onClick={()=>navigate(tab)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={icons[tab]}/></svg>
        {tab}{tab==='Projects' && <span>{projects.length}</span>}</button>)}</nav>
      <div className="owner row"><img alt="" src={profile.photo ? asset(profile.photo):portrait}/><div><strong>{profile.name}</strong><a href="/" target="_blank" rel="noreferrer">{online?'View live site':'View local site'} ↗</a></div></div>
    </aside>
    <div className="workspace">
      <header>
        <div className="row actions">
          <span className="local">{offline?'Preview only':online?'Online editor':'Local only'}</span>
          <span className="status" role="status">{busy?(message==='Checking the public site…'?message:'Working…'):message || status}</span>
          {section!=='Account' && section!=='Storage & sync' && <>
          <button disabled={offline||busy||!dirty} onClick={()=>save('draft')}>Save draft</button>
          <button disabled={busy} onClick={()=>setPreview(true)}>Preview</button>
          <button className="primary" disabled={offline||busy||!changed} onClick={()=>save('publish')}>{online?'Publish':'Publish locally'}</button>
          </>}
          {online && <button disabled={busy} onClick={async()=>{if(!dirty||confirm('Sign out and lose unsaved changes?')){try{await request('logout');location.reload()}catch(e){setError(errorText(e))}}}}>Sign out</button>}
        </div>
        {online && <TransferBar/>}
        {error && <div className="alert" role="alert">{error}</div>}
      </header>
      <main inert={busy}>
        {online && !username && section!=='Account' && <p className="offline-note">Using your key for 30 minutes. <button className="link" onClick={()=>navigate('Account')}>Set up username and password</button></p>}
        {offline && <p className="offline-note">You can try changes here. Open <strong>Portfolio Editor.cmd</strong> to save them.</p>}
        {project && <button className="link" onClick={()=>navigate('Projects')}>← All projects</button>}
        <div className="heading row spread">
          <div><h1>{project ? (project.name||'New project') : section}</h1>
            {section==='Projects' && !project && <p>{projects.filter(p=>p.visible).length} visible · Change the order or edit a project.</p>}
          </div>
          {section==='Projects' && !project && <button className="primary" onClick={()=>{
            set({projects:[{...empty},...projects]});navigate('Projects',0);
          }}>＋ Add project</button>}
        </div>
        {section==='Projects'&&!project && <div className="panel row spread">
          <div><h2>Have a link to your work?</h2><p>Share a website, Drive folder, Figma design or social post. No upload needed.</p></div>
          <button onClick={()=>{set({projects:[{...empty,category:'Project',linkText:'View work',coverRemoved:true},...projects]});navigate('Projects',0)}}>＋ Link project</button>
        </div>}
        {section==='Projects' && (project && index!==null ? editProject(project,index) :
          <div className="list">{projects.map((p,i)=><article key={i} className={'project row '+(!p.visible?'hidden':'')}>
            <div className="order">
              <button disabled={!i} aria-label={'Move '+p.name+' up'} onClick={()=>move(i,-1)}>↑</button>
              <button disabled={i===projects.length-1} aria-label={'Move '+p.name+' down'} onClick={()=>move(i,1)}>↓</button>
            </div>
            <div className={'thumb '+(p.images.length?'custom':p.illustration)}>{thumbnail(p,salon,removed.posts) ? <img src={thumbnail(p,salon,removed.posts)} alt=""/> : (p.name[0]||'+')}</div>
            <div className="summary"><small>{p.category || 'Uncategorized'}</small><h2>{p.name || 'Untitled project'}</h2>{mediaActions(p,i)}</div>
            <button className="visibility" role="switch" aria-label={'Show '+p.name} aria-checked={p.visible} onClick={()=>update(i,{visible:!p.visible})}><i/>{p.visible?'Visible':'Hidden'}</button>
            <button onClick={()=>navigate('Projects',i)}>Edit</button>
          </article>)}
          {!projects.length && <p className="panel">Use Add project to start your collection.</p>}</div>)}
        {section==='Photos & video' && <>
          {profilePhoto}
          <VideoEditor key={film.video+String(removed.video)} id={film.video} intro poster={poster}
            removed={removed.video} toggle={()=>toggle('video')}
            cover={setPoster}
            change={(video,clip)=>set({removed:{...removed,video:false,poster:clip?removed.poster:false},film:video?{video,poster:clip?film.poster:'',credit:clip?film.credit:''}:{...initial.film}})}/>
          {!removed.video && <><div className="panel row media movie-cover">
            {poster && <img src={poster} alt="Video cover"/>}
            <div><h2>Video cover</h2><p>{removed.poster?'Removed from the video.':poster?'16:9 works best.':'Choose an image or use a video frame.'}</p></div>
            {poster ? <PhotoTools label="video cover" src={poster} ratio={16/9} change={setPoster} replaceLabel="Change cover"/>
              : <Upload label="Add cover" onFiles={files=>run(async()=>{
                if((!online && files[0].size>6*1024*1024) || !imageTypes.split(',').includes(files[0].type))throw new Error('Choose an image up to 6 MB.');
                const {id}=await request<{id:string}>('upload',files[0]);
                setPoster(id);
              })}/>}
            {(poster || removed.poster) && <Removal label="cover" removed={removed.poster} toggle={()=>toggle('poster')}/>}
            {film.poster && !film.video && !removed.poster && <button onClick={()=>setPoster('')}>Use original</button>}
          </div>
          <div className="panel"><Field label="Video credit (optional)" value={film.credit} change={credit=>set({film:{...film,credit}})}/>
            {film.video && <p>{youtubeId(film.video)?'YouTube supplies the default thumbnail and captions.':'The original captions only appear with the original video.'}</p>}</div></>}
          <div className="panel"><h2>Project photos and videos</h2>
            {projects.map((p,n)=><div className="row media-row" key={n}>
              {thumbnail(p,salon,removed.posts)&&<img src={thumbnail(p,salon,removed.posts)} alt=""/>}
              <strong>{p.name||'Untitled project'}</strong>
              {mediaActions(p,n)}
              <button onClick={()=>showMedia(n)}>Edit media</button>
            </div>)}
          </div>
        </>}
        {section==='Profile & CV' && <>
          {profilePhoto}
          <div className="panel form">{fields('profile',[['name','Full name'],['location','Location'],['headline','Headline',2],['intro','Introduction',4]])}</div>
          <div className="panel row media"><div><h2>CV</h2>{removed.cv?<p>Removed from the page.</p>:<a href={profile.cv ? asset(profile.cv) : '/Forhad-Hassan-CV.pdf?original=1'} download="Forhad-Hassan-CV.pdf">Download {profile.cv?'new':'original'} PDF ↓</a>}
            <p>PDF only · Up to 6 MB</p></div>
            <Upload label={removed.cv?"Add CV":"Replace CV"} pdf onFiles={files=>upload(files,'cv')}/>
            <Removal label="CV" removed={removed.cv} toggle={()=>toggle('cv')}/>
            {profile.cv && !removed.cv && <button onClick={()=>set({profile:{...profile,cv:''}})}>Use original</button>}</div>
        </>}
        {section==='Experience' && <div className="panel form">{fields('job',[
          ['role','Job title'],['company','Company'],['url','Company website'],['period','Dates'],['location','Location'],['responsibilities','Responsibilities',6,'One item per line.']
        ])}</div>}
        {section==='About & skills' && <>
          <div className="panel form">{fields('about',[
            ['bio','About me',5],['degree','Degree'],['university','University'],['url','University website'],['year','Year of study'],
            ['course','Training'],['provider','Training provider'],['duration','Course details'],['languages','Languages'],['roles','Open to work',2],['availability','Location and work preferences',2],
          ])}</div>
          <div className="row spread"><h2>Skills</h2><button onClick={()=>set({skillGroups:[...skillGroups,{name:'',skills:''}]})}>＋ Add group</button></div>
          {skillGroups.map((g,i)=><div className="panel form" key={i}>
            <Field label="Group name" value={g.name} change={name=>set({skillGroups:skillGroups.map((v,n)=>i===n?{...v,name}:v)})}/>
            <button className="danger" onClick={()=>set({skillGroups:skillGroups.filter((_,n)=>n!==i)})}>Remove group</button>
            <Field label="Skills" rows={3} value={g.skills} change={skills=>set({skillGroups:skillGroups.map((v,n)=>i===n?{...v,skills}:v)})}/>
          </div>)}
        </>}
        {section==='Contact' && <>
          <div className="panel"><Field label="Email address" value={page.email} change={email=>set({email})}/></div>
          <div className="row spread"><h2>Contact links</h2><button onClick={()=>set({contacts:[...contacts,{label:'',href:''}]})}>＋ Add link</button></div>
          {contacts.map((item,i)=><div className="panel form contact" key={i}>
            <Field label="Label" value={item.label} change={label=>set({contacts:contacts.map((v,n)=>i===n?{...v,label}:v)})}/>
            <Field label="Link" placeholder="https:// or tel:" value={item.href} change={href=>set({contacts:contacts.map((v,n)=>i===n?{...v,href}:v)})}/>
            <button className="danger" onClick={()=>set({contacts:contacts.filter((_,n)=>i!==n)})}>Remove</button>
          </div>)}
        </>}
        {online && section==='Storage & sync' && <Storage release={state}/>}
        {online && section==='Account' && <AccountSettings username={username} onSetup={async()=>{
          const info=await request<{username:string}>('access');
          setUsername(info.username);
        }}/> }
        {section==='History' && <>
          <p>Load an earlier page into the editor. The site stays the same until you publish.</p>
          {state.history.map(({id,stamp},i)=><div key={id} className="panel row spread"><div><h2>{id===1 ? 'Original portfolio' : 'Version '+id}{!i && ' · Current'}</h2><p>{date(stamp)}</p></div>
            <button onClick={()=>{if(!dirty || confirm('Replace the unsaved changes in the editor?')) void run(async()=>{
              const data=offline?initial:await request<Portfolio>('version',{id});setPage(data);navigate('Projects');setMessage('Loaded version '+id);
            })}}>Load in editor</button></div>)}
        </>}
        <footer className="row spread"><span>{offline?'Changes reset on reload.':online?'Drafts are private until you publish.':'Changes stay on this computer.'}</span>
          {(state.draft || dirty) && <button className="link" onClick={()=>save('discard')}>Discard draft</button>}
          <a href="/" target="_blank" rel="noreferrer">{online?'View live site':'View local site'} ↗</a>
        </footer>
      </main>
    </div>
    {videoTarget && <VideoDialog project={projects[videoTarget.project]} replace={videoTarget.replace}
      close={()=>setVideoTarget(null)} change={fields=>{
        update(videoTarget.project,fields);
        if(index!==videoTarget.project) navigate('Projects',videoTarget.project);
        setMessage('Video saved in editor · Not published');
        const selected=fields.video ?? fields.extraVideos?.[videoTarget.replace===undefined?fields.extraVideos.length-1:videoTarget.replace-1];
        requestAnimationFrame(()=>Array.from(document.querySelectorAll<HTMLElement>('.video-entry'))
          .find(el=>el.dataset.video===selected)?.scrollIntoView({block:'center'}));
      }}/>}
    {preview && <Preview page={page} close={()=>setPreview(false)}/>}
  </div></MediaBusy.Provider>;
}

const root = createRoot(document.getElementById('editor')!);
root.render(<p className="notice">Opening the editor…</p>);
async function openEditor(username:string) {
  const start=await request<EditorState>('editor');
  if(online)void request('sync-archive').catch(()=>{});
  root.render(<Editor start={start} user={username}/>);
}
if(online) root.render(<Login open={openEditor}/>);
else if(offline) root.render(<Editor start={{published:initial,revision:0,saved:null,draft:null,history:[{id:1,stamp:new Date().toISOString()}]}}/>);
else request<EditorState>('editor').then(start=>root.render(<Editor start={start}/>))
  .catch(()=>root.render(<div className="notice"><h1>Local editor</h1><p>Open Portfolio Editor.cmd on your computer, then visit <a href="http://127.0.0.1:4180/admin/">the local editor</a>.</p></div>));
