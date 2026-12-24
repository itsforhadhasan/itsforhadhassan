import './player.css';
import {useState} from 'react';

export function youtubeId(value:string) {
  return /^yt:([A-Za-z0-9_-]{11})$/.exec(value)?.[1] || '';
}

export function parseYouTube(input:string) {
  try {
    const url = new URL(input.trim());
    if (!['https:','http:'].includes(url.protocol) || url.username || url.password || url.port) return '';
    const host = url.hostname.toLowerCase().replace(/^www\./,'');
    let key = '';
    if(host==='youtu.be') key=url.pathname.slice(1).replace(/\/$/,'');
    if(['youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com'].includes(host))
      key = url.pathname==='/watch' ? url.searchParams.get('v') || '' :
        /^\/(?:embed|shorts|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1] || '';
    return youtubeId('yt:'+key);
  } catch { return ''; }
}
export const youtubeLink=(key:string)=>'https://www.youtube.com/watch?v='+key;
export const youtubeCover=(key:string)=>'https://i.ytimg.com/vi/'+key+'/hqdefault.jpg';

export function Player({code,title,poster,active,onPlay}:{code:string;title:string;poster?:string;active?:boolean;onPlay?:()=>void}) {
  const [started,setStarted]=useState(false);
  return <div className="yt-frame">
    {(started||active) ? <iframe title={title} src={'https://www.youtube-nocookie.com/embed/'+code+'?autoplay=1&playsinline=1'}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/> :
      <button type="button" className="yt-play" aria-label={'Play '+title} onClick={()=>{setStarted(true);onPlay?.()}}>
        <img loading="lazy" alt="" src={poster||youtubeCover(code)}/><span aria-hidden="true">▶</span>
      </button>}
  </div>;
}

export function YouTubeInput({current,apply}:{current:string;apply:(value:string)=>void}) {
  const [value,setValue]=useState('');
  const code=parseYouTube(value);
  let link='';
  try{
    const url=new URL(value.trim());
    if(url.protocol==='https:' && !url.username && !url.password && !/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(url.hostname))link=url.href;
  }catch{ /* Wait until the URL is complete. */ }
  const pick=code?'yt:'+code:link;
  return <div className="yt-input">
    <div><strong>Video link · YouTube or other website</strong>
      <div className="row"><input aria-label="Video link" type="url" placeholder="YouTube, Drive, Facebook or any https:// link" value={value}
        onChange={e=>setValue(e.target.value)} onKeyDown={e=>{if(e.key==='Enter' && pick){e.preventDefault();apply(pick);setValue('')}}}/>
        <button type="button" className="primary" disabled={!pick} onClick={()=>{apply(pick);setValue('')}}>Use video</button></div>
    </div>
    {value && !pick && <small role="alert">Use a YouTube video or a valid HTTPS link.</small>}
    {link && <small>Other links open in a new tab. <a href={link} target="_blank" rel="noreferrer">Test link ↗</a></small>}
    {code && <div className="row"><img src={youtubeCover(code)} alt="" width="96" height="54"/>
      <a href={youtubeLink(code)} target="_blank" rel="noreferrer">Check video ↗</a></div>}
    <small>For large videos, upload as Unlisted in <a href="https://studio.youtube.com/" target="_blank" rel="noreferrer">YouTube Studio ↗</a>. Allow embedding. Only the link goes into this portfolio.</small>
    {current && <a href={youtubeLink(current)} target="_blank" rel="noreferrer">Open current video on YouTube ↗</a>}
  </div>
}
