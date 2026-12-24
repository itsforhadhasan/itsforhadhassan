import {useState} from 'react';
import {asset} from './media-editor';
import {shortAddress} from './work-library';
import {youtubeCover, youtubeId, youtubeLink} from './youtube';

// Only YouTube provides a reliable thumbnail. Never fetch arbitrary links for previews.
export function WorkLink({video,href}:{video:string;href?:string}) {
  const [failed,setFailed]=useState('');
  const yt=youtubeId(video);
  const url=href || (yt?youtubeLink(yt):video.startsWith('https://')?video:'');
  if(!url)return video?<video controls preload="metadata" src={asset(video)}/>:<span>Enter a link</span>;
  return <a className="work-thumb short-work" href={url} target="_blank" rel="noreferrer" title={url}>
    {yt&&failed!==yt?<img alt="YouTube" loading="lazy" src={youtubeCover(yt)} onError={()=>setFailed(yt)}/>:
      <b aria-hidden="true">{video?'▷':'↗'}</b>}
    <span>{shortAddress(url)} ↗</span>
  </a>;
}
