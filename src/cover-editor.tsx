import {useState} from 'react';
import {offline, type Portfolio, type PortfolioProject} from './portfolio';
import {asset,PhotoTools,request} from './media-editor';
import {library,normalizedVideos} from './work-library';
import {coverSource,manualCover,projectCover,savedPreview,ordinal} from './project-covers';

async function fetchCover(href:string) {
  const response=await fetch('/api/link-cover',{
    method:'POST',headers:{'Content-Type':'application/json','X-Portfolio-Editor':'1'},
    body:JSON.stringify({href}),signal:AbortSignal.timeout(12000),
  });
  if(response.status===204)return '';
  if(!response.ok)throw Error('Could not read the page.');
  const blob=await response.blob();
  if(!['image/jpeg','image/png','image/webp'].includes(blob.type))return '';
  const file=new File([blob],'cover.'+blob.type.split('/')[1],{type:blob.type});
  return (await request<{id:string}>('upload',file)).id;
}

// Resolve only new links after the editor chooses Save or Publish. Public
// visitors never cause server-side requests to third-party sites.
export async function prepareCovers(page:Portfolio){
  if(offline)return page;
  const projects=[...page.projects];
  const pending=new Map<string,Promise<string>>();
  for(let i=0;i<projects.length;i++){
    const p=projects[i],href=coverSource(p);
    if(p.linkCover && p.linkCover.href!==href)projects[i]={...p,linkCover:undefined};
    if(!href.startsWith('https://')||manualCover(p)||savedPreview(href)||p.linkCover?.href===href)continue;
    try{
      const task=pending.get(href)??fetchCover(href);
      pending.set(href,task);
      projects[i]={...p,linkCover:{href,id:await task}};
    }catch{ /* Keep the project editable when a page or its preview is unavailable. */ }
  }
  return {...page,projects};
}

export function Priority({project,index,count,move}:{
  project:PortfolioProject; index:number; count:number; move:(from:number,to:number)=>void
}){
  return <label className="priority">Priority
    <select aria-label={'Priority for '+(project.name||'New project')} value={index} onChange={e=>move(index,Number(e.target.value))}>
      {Array.from({length:count},(_,n)=><option key={n} value={n}>{ordinal(n+1)}</option>)}
    </select>
  </label>;
}

export function CoverEditor({project:p,posts,change,run}:{
  project:PortfolioProject; posts:boolean[]; change:(fields:Partial<PortfolioProject>)=>void;
  run:(task:()=>Promise<void>)=>Promise<void>;
}){
  const [notice,setNotice]=useState('');
  const source=coverSource(p),cover=projectCover(p,asset);
  const manual=manualCover(p);
  const bundled=savedPreview(source);
  const noImage=!manual&&!cover&&p.linkCover?.href===source;
  function reset(){
    const resetGallery=p.work||p.images.length?
      {...normalizedVideos(p),work:{...library(p,posts),cover:-1}}:{};
    change({...resetGallery,coverImage:'',coverRemoved:false});
    setNotice('');
  }
  function refresh(){
    void run(async()=>{
      setNotice('');
      const id=await fetchCover(source);
      if(id)change({linkCover:{href:source,id}});
      setNotice(id?'Preview ready. Save or publish to keep it.':'This link has no available preview. You can upload a cover.');
    });
  }
  return <section className="panel cover-settings">
    <div className={'cover-sample'+(p.illustration==='amar-salon'&&!manual&&!p.coverSource?' salon-banner':'')}>{cover?<img alt={p.name+' cover'} src={cover}/>:<strong>{p.name||'Project'}</strong>}</div>
    <div>
      <h2>Project cover</h2>
      <p>{manual?'Your selected image takes priority.':cover?'Using the link cover.':noImage?'No preview was available. You can upload a cover.':
        'We look for a public preview when you save or publish.'}</p>
      <label>Cover source (optional)
        <input type="url" placeholder={source||'Facebook page or website URL'} value={p.coverSource||''}
          onChange={e=>{change({coverSource:e.target.value.trim()});setNotice('')}}/>
        <small>Leave blank to use the project link. A cover upload stays out of the work gallery.</small>
      </label>
      <div className="row">
        <PhotoTools label="project cover" src={cover} removed={!cover||cover.startsWith('https://')} ratio={16/9}
          replaceLabel={manual?'Replace cover':'Upload cover'} change={coverImage=>{
            const work=p.work?{...p.work,cover:-1}:undefined;
            change({coverImage,coverRemoved:false,...(work?{work}:{})});
            setNotice('');
          }}/>
        {manual&&<button onClick={reset}>Use link cover</button>}
        {!offline&&!manual&&!bundled&&source.startsWith('https://')&&<button onClick={refresh}>{cover?'Refresh preview':'Get preview'}</button>}
      </div>
      {notice&&<small role="status">{notice}</small>}
    </div>
  </section>;
}
