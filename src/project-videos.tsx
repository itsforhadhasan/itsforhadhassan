import {useState} from 'react';
import {asset} from './media-editor';
import {isAudioURL,shortAddress} from './work-library';
import {youtubeCover, youtubeId, youtubeLink} from './youtube';

// Only YouTube provides a reliable thumbnail. Never fetch arbitrary links for previews.
export function WorkLink({video,href,audio}:{video:string;href?:string;audio?:boolean}) {
  const [failed,setFailed]=useState('');
  const yt=youtubeId(video);
  const url=href || (yt?youtubeLink(yt):video.startsWith('https://')?video:'');
  if(!url)return video?<video controls preload="metadata" src={asset(video)}/>:<span>Enter a link</span>;
  if(audio && isAudioURL(url))return <audio controls preload="none" src={url} aria-label="Preview audio"/>;
  return <a className="work-thumb short-work" href={url} target="_blank" rel="noreferrer" title={url}>
    {yt&&failed!==yt?<img alt="YouTube" loading="lazy" src={youtubeCover(yt)} onError={()=>setFailed(yt)}/>:
      <b aria-hidden="true">{video?'▷':'↗'}</b>}
    <span>{shortAddress(url)} ↗</span>
  </a>;
}
