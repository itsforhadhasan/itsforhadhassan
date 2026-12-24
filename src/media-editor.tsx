import { transfer } from './transfers';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { formatTime, offline } from './portfolio';

export const online = typeof location !== 'undefined' && location.origin === 'https://forhad-hassan.vercel.app';
import { Player, YouTubeInput, youtubeId } from './youtube';
export const photoTypes = 'image/jpeg,image/png,image/webp';
export const asset = (id:string) => offline ? id : '/api/media/' + id;
export const originalVideo = '../forhad-intro.mp4?v=e0d4bb68';
export const originalCover = '../intro-cover.jpg?v=e0d4bb68';

export async function request<T>(route:string, data:object = {}):Promise<T> {
  const file = data instanceof File;
  if (offline) {
    if (file) return {id: URL.createObjectURL(data)} as T;
    throw new Error('Open Portfolio Editor.cmd to save your work.');
  }
  if(online && file) return await transfer(route,data) as T;
  const response = await fetch('/api/' + route, {
    method:'POST',headers:{'X-Portfolio-Editor':'1','Content-Type':file?'application/octet-stream':'application/json'},
    body:file ? data : JSON.stringify(data),
  });
  if(!response.headers.get('content-type')?.includes('application/json')) throw new Error(online?'Server unavailable. Try again shortly.':'Start the local server with Portfolio Editor.cmd.');
  const result = await response.json();
  if(!response.ok) throw new Error(response.status===401 && route==='save' ?
    'Your session expired. Keep this tab open, sign in to the admin in a new tab, then retry here.' : result.error);
  return result;
}

async function imageId(file:File) {
  if(!photoTypes.split(',').includes(file.type) || (!online && file.size>6*1024*1024))
    throw new Error('Choose a JPG, PNG or WebP image up to 6 MB.');
  const result=await request<{id:string}>('upload',file);
  if(result.id.endsWith('.pdf')) throw new Error('Choose an image file.');
  return result.id;
}

function imageFile(canvas:HTMLCanvasElement) {
  return new Promise<File>((resolve,reject)=>{
    try {
      canvas.toBlob(blob=>{
        if(!blob) return reject(new Error('Cannot save the picture. Try another image.'));
        resolve(new File([blob], 'edited.webp', {type:blob.type}));
      },'image/webp',.95);
    } catch {
      reject(new Error('Open Portfolio Editor.cmd to edit this original file, or choose a new file.'));
    }
  });
}

export const MediaBusy = createContext<(value:boolean)=>void>(()=>{});
function useTask() {
  const lock=useContext(MediaBusy);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function run(action:()=>Promise<void>) {
    if(busy) return;
    setError('');setBusy(true);lock(true);
    try{await action();}catch(e){setError(e instanceof Error?e.message:'Please try again.');}
    finally{setBusy(false);lock(false);}
  }
  return {busy,run,error};
}
function Choose({label,video,onPick,disabled}:{label:string; video?:boolean; onPick:(f:File)=>void; disabled:boolean}) {
  return <label className="btn file">{label}<input type="file" disabled={disabled} accept={video?'video/mp4,.mp4':photoTypes}
    onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)onPick(file)}}/></label>;
}

const untouched={angle:0, zoom:1, x:0, y:0, brightness:100, contrast:100};
const ratios=[['Original',0],['1:1',1],['4:5',4/5],['16:9',16/9],['9:16',9/16]] as const;
type PhotoProps={src:string; label:string; change:(id:string)=>void; ratio?:number; replaceLabel?:string; removed?:boolean};

function CropDialog({src,label,change,ratio=0,close}:PhotoProps & {close:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const [photo,setPhoto]=useState<HTMLImageElement>();
  const [failed,setFailed]=useState(false);
  const [edit,setEdit]=useState({...untouched,ratio});
  const {busy,run,error}=useTask();
  useEffect(()=>{
    dialog.current?.showModal();
    const image=new Image();
    image.onload=()=>setPhoto(image);
    image.onerror=()=>setFailed(true);
    const embedded = offline ? document.getElementById('local-photos')?.textContent : null;
    image.src = embedded ? (JSON.parse(embedded)[src] || src) : src;
    return ()=>{image.onload=null;image.onerror=null;};
  },[src]);
  useEffect(()=>{
    if(!photo || !canvas.current) return;
    const c=canvas.current;
    const rotate=edit.angle%180!==0;
    const w=rotate?photo.naturalHeight:photo.naturalWidth;
    const h=rotate?photo.naturalWidth:photo.naturalHeight;
    const ratio=edit.ratio || w/h;
    const width=Math.min(w,h*ratio), height=width/ratio;
    const scale=Math.min(1,2560/Math.max(width,height));
    c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale));
    const ctx=c.getContext('2d')!;
    ctx.imageSmoothingQuality='high';
    ctx.filter='brightness('+edit.brightness+'%) contrast('+edit.contrast+'%)';
    const fit=Math.max(c.width/w,c.height/h)*edit.zoom;
    ctx.translate(c.width/2-(fit*w-c.width)*edit.x/200,c.height/2-(fit*h-c.height)*edit.y/200);
    ctx.rotate(edit.angle*Math.PI/180);ctx.scale(fit,fit);
    ctx.drawImage(photo,-photo.naturalWidth/2,-photo.naturalHeight/2);
  },[photo,edit]);
  function slider(key:'zoom'|'x'|'y'|'brightness'|'contrast',title:string,min:number,max:number) {
    return <label><span className="row spread">{title}<output>{key==='zoom'?edit[key].toFixed(2)+'×':edit[key]+'%'}</output></span>
      <input type="range" min={min} max={max} step={key==='zoom' ? 0.01 : 1} value={edit[key]} onChange={e=>setEdit({...edit,[key]:Number(e.target.value)})}/></label>;
  }
  return <dialog className="crop-dialog" ref={dialog} aria-label={'Edit '+label} onCancel={e=>{e.preventDefault();if(!busy)close();}}>
    <div className="row spread"><h2>Edit {label}</h2><button disabled={busy} onClick={close}>Cancel</button></div>
    <div className="crop-grid">
      <div className="crop-stage">{failed ? 'Image unavailable' : <canvas ref={canvas} aria-label="Photo preview"/>}</div>
      <div className="sliders">
        <div className="row ratio-set">{ratios.map(([name,n])=><button key={name} aria-pressed={edit.ratio===n}
          onClick={()=>setEdit({...edit,ratio:n,x:0,y:0})}>{name}</button>)}</div>
        {slider('zoom','Zoom',1,4)}{slider('x','Horizontal position',-100,100)}{slider('y','Vertical position',-100,100)}
        {slider('brightness','Brightness',20,180)}{slider('contrast','Contrast',20,180)}
        <div className="row"><button onClick={()=>setEdit({...edit,angle:(edit.angle+90)%360})}>Rotate 90°</button>
          <button onClick={()=>setEdit({...untouched,ratio})}>Reset</button></div>
      </div>
    </div>
    {error && <p role="alert" className="alert">{error}</p>}
    <div className="row spread"><small>Your original file stays unchanged.</small>
      <button className="primary" disabled={!photo||busy} onClick={()=>run(async()=>{
        change(await imageId(await imageFile(canvas.current!)));close();
      })}>{busy?'Saving…':'Apply photo'}</button></div>
  </dialog>;
}

export function PhotoTools(props:PhotoProps) {
  const [edit,setEdit]=useState(false);
  const {busy,run,error}=useTask();
  return <>
    {!props.removed && <button disabled={busy} onClick={()=>setEdit(true)}>Edit photo</button>}
    <Choose disabled={busy} label={busy?'Uploading…':props.replaceLabel || 'Replace'} onPick={f=>run(async()=>props.change(await imageId(f)))}/>
    {edit && <CropDialog {...props} close={()=>setEdit(false)}/>}
    {error && <small className="alert" role="alert">{error}</small>}
  </>;
}

export function Removal({label,removed,toggle,disabled=false}:{
  label:string; removed:boolean; toggle:()=>void; disabled?:boolean;
}) {
  return <button type="button" className={removed?'restore-media':'remove-media'}
    disabled={disabled} onClick={toggle}>{removed?'Restore ':'Remove '}{label}</button>;
}

type VideoProps={
  id:string; change:(id:string,clip?:boolean)=>void; intro?:boolean; poster?:string; cover?:(id:string)=>void;
  removed:boolean; toggle:()=>void;
};
export function VideoEditor({id,change,intro=false,poster,cover,removed,toggle}:VideoProps) {
  const external=id.startsWith('https://');
  const code=youtubeId(id);
  const src=id?asset(id):intro?originalVideo:'';
  const ref=useRef<HTMLVideoElement>(null);
  const [duration,setDuration]=useState(0);
  const [start,setStart]=useState(0);
  const [end,setEnd]=useState(0);
  const [time,setTime]=useState(0);
  const [mute,setMute]=useState(false);
  const [failed,setFailed]=useState(false);
  const [notice,setNotice]=useState('');
  const {busy,run,error}=useTask();
  const preview=useRef(false);
  const valid=Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&end<=duration+.01&&end-start>=.1;
  const edited=mute||start!==0||Math.abs(end-duration)>.01;
  function pause(){
    preview.current=false;
    ref.current?.pause();
  }
  function pick(f:File) {
    pause(); setNotice('');
    void run(async()=>{
      if(f.size>128*1024*1024||!f.name.toLowerCase().endsWith('.mp4')) throw new Error('Use a YouTube link for larger videos. Direct uploads need an MP4 up to 128 MB.');
      const result=await request<{id:string}>('video',f);
      change(result.id);
    });
  }
  function setPoint(startPoint:boolean,n:number) {
    pause();
    const value=Math.round(Math.max(0,Math.min(n,duration))*100)/100;
    if(startPoint)setStart(value);else setEnd(value);
    if(ref.current)ref.current.currentTime=value;
    setNotice('');
  }
  function point(isStart:boolean,value:number) {
    const label=isStart?'Start':'End';
    return <div className="cut-point">
      <label>{label} (sec)<input type="number" min={0} max={duration} step=".01" value={value} onChange={e=>setPoint(isStart,Number(e.target.value))}/></label>
      <button onClick={()=>setPoint(isStart,ref.current?.currentTime||0)}>Use playhead</button>
      <input type="range" aria-label={label+' time'} min={0} max={duration} step=".01" value={value} onChange={e=>setPoint(isStart,Number(e.target.value))}/>
    </div>;
  }
  return <section className="panel movie">
    <div className="row spread"><h2>{intro?'Featured video':'Project video'}</h2>
      <div className="row">{!online && <Choose video disabled={busy} label={src&&!removed?'Replace video':'Add video'} onPick={pick}/>}
        {id && intro && !removed && <button disabled={busy} onClick={()=>{pause();change('');}}>Use original</button>}
        {src && <Removal label="video" removed={removed} disabled={busy} toggle={()=>{pause();toggle();}}/>}
      </div></div>
    <p>{removed?'Removed from the page. Restore it or add another video.':external?'External link · Opens in a new tab.':code?'YouTube · Edit in YouTube Studio.':online?'Add a video link below. No file upload needed.':'Direct upload uses storage · H.264 MP4 · 128 MB / 30 min max'}</p>
    {!offline && <YouTubeInput current={removed?'':code} apply={value=>{pause();change(value)}}/>}
    {code && !removed && <Player key={code} code={code} title="YouTube preview" poster={poster}/>}
    {external && !removed && <a href={id} target="_blank" rel="noreferrer">Open current video ↗</a>}
    {src && !removed && !external && !code && <div className="cut-grid">
      <div>
        <video key={src} ref={ref} src={src} poster={poster||undefined} preload="metadata" controls playsInline muted={mute}
          onLoadedMetadata={e=>{
            const n=Math.round(e.currentTarget.duration*100)/100;
            if(!Number.isFinite(n)) return setFailed(true);
            setDuration(n);setStart(0);setEnd(n);setFailed(false);setTime(0);setMute(false);
          }}
          onError={()=>setFailed(true)}
          onTimeUpdate={e=>{const video=e.currentTarget;setTime(video.currentTime);
            if(preview.current && video.currentTime>=end){pause();video.currentTime=end;}}}/>
        <div className="row spread"><small>Playhead {time.toFixed(2)}s / {formatTime(duration)}</small>
          {cover && <button className="link" disabled={busy||!duration} onClick={()=>run(async()=>{
            const video=ref.current!;
            pause();
            if(video.readyState<2||video.seeking)throw new Error('Play the video and pause on the frame you want.');
            const c=document.createElement('canvas');
            c.width=video.videoWidth;c.height=video.videoHeight;c.getContext('2d')!.drawImage(video,0,0);
            cover(await imageId(await imageFile(c)));setNotice('Frame set as cover.');
          })}>Use frame as cover</button>}</div>
      </div>
      <div className="cuts" inert={busy}>
        {point(true,start)}{point(false,end)}
        <div className="row spread"><label className="row toggle"><input type="checkbox" checked={mute} onChange={e=>{setMute(e.target.checked);if(ref.current)ref.current.muted=e.target.checked;}}/>Mute audio</label>
          <small>{valid ? (end-start).toFixed(2)+'s selected' : 'Check the times'}</small></div>
        <div className="row">
          <button disabled={!valid} onClick={()=>run(async()=>{
            const v=ref.current!;v.currentTime=start;v.muted=mute;preview.current=true;await v.play();
          })}>Preview clip</button>
          <button disabled={!valid||!edited||offline} className="primary" onClick={()=>run(async()=>{
            pause();setNotice('');
            const result=await request<{id:string}>('clip',{id,start,end,mute});
            change(result.id,true);
          })}>Apply clip</button>
          <button className="link" disabled={!edited} onClick={()=>{setPoint(true,0);setEnd(duration);setMute(false);if(ref.current)ref.current.muted=false;}}>Reset</button>
        </div>
        <small>{offline?'Use Portfolio Editor.cmd to apply a cut or mute the saved video.':'Apply a clip to create a new video. Save your draft to keep it.'}</small>
      </div>
    </div>}
    {failed && !removed && <p className="alert">This file cannot play. Choose an H.264 MP4.</p>}
    {busy && <p role="status">Processing video… Keep this page open.</p>}
    {notice && <p role="status">{notice}</p>}
    {error && <p className="alert" role="alert">{error}</p>}
  </section>;
}
