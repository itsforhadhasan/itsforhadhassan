import { useEffect, useState } from 'react';
import { request } from './media-editor';
import { sha, size, type Progress } from './transfers';

type Release={publicHash?:string;history:{id:number}[]};
const repository='https://github.com/itsforhadhasan/itsforhadhassan';
const digest=async(page:unknown)=>sha(new TextEncoder().encode(JSON.stringify(page)).buffer);

async function readLive(expected:Release) {
  const result=await fetch('/api/portfolio?check='+Date.now(),{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(12000)});
  if(!result.ok || result.headers.get('X-Portfolio-Version')!==String(expected.history[0].id))
    throw Error('The public version does not match. Reload before making more changes.');
  const page=await result.json();
  if(!expected.publicHash || (await digest(page))!==expected.publicHash)throw Error('The public content does not match.');
  return page;
}
async function checkMedia(page:unknown) {
  const files=Array.from(new Set(Array.from(JSON.stringify(page).matchAll(/"([a-f0-9]{64}\.(?:jpg|png|webp|pdf|mp4))"/g),m=>m[1])));
  for(let i=0;i<files.length;i+=4){
    await Promise.all(files.slice(i,i+4).map(async id=>{
      const r=await fetch('/api/media/'+id,{method:'HEAD',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(!r.ok || !/^(image\/|video\/|application\/pdf)/.test(r.headers.get('content-type')||''))throw Error('A public file could not be verified.');
    }));
  }
}
export async function verifyLive(expected:Release) {
  let failure='Public page unavailable.';
  for(const delay of [0,800,2000]){
    if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
    try {
      const page=await readLive(expected);
      await checkMedia(page);
      if(typeof BroadcastChannel!=='undefined'){
        const channel=new BroadcastChannel('portfolio-published');
        channel.postMessage(expected.history[0].id);
        channel.close();
      }
      return;
    } catch(e){if(e instanceof Error) failure=e.message}
  }
  throw Error('Saved, but not verified. '+failure+' Check again under Storage & sync.');
}

export function TransferBar() {
  const [progress,set]=useState<Progress>();
  useEffect(()=>{
    let timer:number|undefined;
    const listener=(event:Event)=>{
      const next=(event as CustomEvent<Progress>).detail;
      set(next);
      window.clearTimeout(timer);
      if(next.done)timer=window.setTimeout(()=>set(undefined),6500);
    };
    window.addEventListener('transfer',listener);
    return ()=>{window.removeEventListener('transfer',listener);window.clearTimeout(timer)};
  },[]);
  if(!progress)return null;
  return <div className="transfer-bar" role="status"><span>{progress.stage}</span>
    {!progress.failed && <><progress max={100} value={progress.percent}/><b>{progress.percent}%</b></>}</div>;
}

type Usage={bytes:number;movies:number;photos:number;files:number;limit:number;snapshotBytes:number|null;backupLimit:number;backupStatus:'ok'|'warning'|'over'};
export function Storage({release}:{release:Release}) {
  const [usage,setUsage]=useState<Usage>();
  const [error,setError]=useState('');
  const [live,setLive]=useState('');
  const [backup,setBackup]=useState('');
  const [busy,setBusy]=useState(false);
  async function refresh(){
    setBusy(true);setError('');setLive('Checking…');setBackup('Checking…');
    await Promise.all([
      request('sync-archive').then(()=>request<Usage>('storage')).then(setUsage).catch(()=>setError('Storage usage is unavailable.')),
      verifyLive(release).then(()=>setLive('Verified · Version '+release.history[0].id)).catch(()=>setLive('Not verified · Reload and check again')),
      fetch('https://raw.githubusercontent.com/itsforhadhasan/itsforhadhassan/main/public/published/page.json?check='+Date.now(),
        {credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
        .then(async r=>{
          if(!r.ok) throw Error();
          setBackup(await digest(await r.json())===release.publicHash?'Matches saved public content':'Waiting for the next backup');
        }).catch(()=>setBackup('Could not check GitHub'))
    ]);
    setBusy(false);
  }
  useEffect(()=>{void refresh()},[release]);
  const percent=usage?Math.round(usage.bytes/usage.limit*1000)/10:0;
  return <div className="sync">
    <section className="panel">
      <div className="row spread"><h2>Publishing checks</h2><button disabled={busy} onClick={refresh}>{busy?'Checking…':'Check again'}</button></div>
      <div className="row spread"><a href="/" target="_blank" rel="noreferrer">Live site ↗</a><strong>{live}</strong></div>
      <div className="row spread"><a href={repository+'/tree/main/public/published'} target="_blank" rel="noreferrer">GitHub snapshot ↗</a><strong>{backup}</strong></div>
      <p>Publish updates the site first. GitHub checks the latest public content twice an hour. It keeps images, PDFs, text and video references. MP4 files stay in storage.</p>
      <a href={repository+'/actions/workflows/published.yml'} target="_blank" rel="noreferrer">View backup runs or run one now ↗</a>
    </section>
    <section className="panel">
      <h2>GitHub · Photos and PDFs</h2>
      {error && <p role="alert">{error}</p>}
      {usage && <>
        {usage.snapshotBytes===null ? <p>GitHub usage unavailable. Stored files are unchanged.</p> : <>
        <div className="row spread"><strong>GitHub first</strong><span>{size(usage.snapshotBytes)} of 1 GB</span></div>
        <progress max={usage.backupLimit} value={usage.snapshotBytes} aria-label="Public backup size"/>
        {usage.backupStatus!=='ok' && <p className="alert">{usage.backupStatus==='over'?'New files will stay on Vercel.':'At least 80% used. Files that do not fit will stay on Vercel.'}</p>}
        </>}
        <p>Published images and PDFs move to GitHub after verification. Files that do not fit stay on Vercel. Older archived files still count. Links use no media storage.</p>
        <h2>Vercel · Private storage and overflow</h2>
        <div className="row spread"><strong>{size(usage.bytes)} of 1 GB</strong><span>{percent===0 && usage.bytes>0?'<0.1':percent}%</span></div>
        <progress max={usage.limit} value={usage.bytes} aria-label="Current storage"/>
        {percent>=80 && <p className="alert">Storage is nearly full. Use YouTube links for new videos.</p>}
        <div className="row spread"><span>Videos</span><strong>{size(usage.movies)}</strong></div>
        <div className="row spread"><span>Images</span><strong>{size(usage.photos)}</strong></div>
        <div className="row spread"><span>PDFs, drafts and other data</span><strong>{size(usage.bytes-usage.movies-usage.photos)}</strong></div>
        <p>{usage.files} media files. This is the current size, not monthly usage or traffic. Uploads pause if they would exceed 95%, including temporary chunks. Removing an item from a page keeps its file for version history.</p>
      </>}
    </section>
  </div>;
}
