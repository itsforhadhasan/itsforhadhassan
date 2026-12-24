import {useLayoutEffect, useRef, useState} from 'react';
import {Player, YouTubeInput, youtubeId, youtubeLink} from './youtube';
import {online, Removal, VideoEditor} from './media-editor';
import type {PortfolioProject} from './portfolio';

type Change = (fields:Partial<PortfolioProject>)=>void;
export type VideoTarget = {project:number; replace?:number};

export function VideoDialog({project,replace,change,close}:{
  project:PortfolioProject; replace?:number; change:Change; close:()=>void
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [error,setError]=useState('');
  useLayoutEffect(()=>{
    const node=dialog.current!;
    node.showModal();
    node.querySelector('input')?.focus();
    return ()=>node.close();
  },[]);
  const extras=project.extraVideos||[];
  const slot=replace ?? (project.video && !project.videoRemoved ? extras.length+1 : 0);
  function apply(id:string) {
    if([project.video,...extras].some((v,i)=>i!==slot && v===id)){
      setError('This video is already in the project.');
      return;
    }
    if(slot===0) change({video:id,videoRemoved:false});
    else {
      const extraVideos=[...extras];
      extraVideos[slot-1]=id;
      change({extraVideos});
    }
    close();
  }
  return <dialog className="crop-dialog video-dialog" ref={dialog} onCancel={close} aria-labelledby="video-title">
    <div className="row spread">
      <h2 id="video-title">{replace===undefined?'Add video':'Replace video'}</h2>
      <button type="button" onClick={close}>Cancel</button>
    </div>
    <p>{project.name || 'New project'}</p>
    <YouTubeInput current="" apply={apply}/>
    {error && <p role="alert" className="alert">{error}</p>}
  </dialog>;
}

export function ProjectVideos({project:p,change,replace}:{
  project:PortfolioProject; change:Change; replace:(slot:number)=>void
}) {
  const extras=p.extraVideos||[];
  const legacy=!online || (p.video && !youtubeId(p.video) && !p.video.startsWith('https://'));
  const toggle=()=>change({videoRemoved:!p.videoRemoved});
  return <>
    {legacy && <VideoEditor key={p.video+String(p.videoRemoved)} id={p.video} removed={p.videoRemoved}
      toggle={toggle} change={video=>change({video,videoRemoved:false})}/>}
    {((!legacy && p.video) || extras.length>0) && <section className="panel video-list">
      <h2>Videos</h2>
      {[p.video,...extras].map((id,n)=>{
        if(n===0 && legacy) return null;
        const code=youtubeId(id);
        const hidden=n===0 && p.videoRemoved;
        return <div className="video-entry" key={id} data-video={id}>
          <div className="row spread">
            <strong>Video {n+1} · {hidden?'Removed':code?'YouTube':'External link'}</strong>
            <div className="row">
              <button onClick={()=>replace(n)}>Replace video</button>
              {n===0 ? <Removal label="video" removed={hidden} toggle={toggle}/> :
                <button className="remove-media" onClick={()=>change({extraVideos:extras.filter((_,i)=>i!==n-1)})}>Remove video</button>}
            </div>
          </div>
          {!hidden && <>
            {code && <Player code={code} title={'Video '+(n+1)}/>}
            <a href={code?youtubeLink(code):id} target="_blank" rel="noreferrer">{code?youtubeLink(code):id} ↗</a>
          </>}
        </div>;
      })}
    </section>}
  </>;
}
