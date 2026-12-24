import {createHash} from 'node:crypto';
import {mediaPattern,maxUpload,backupLimit} from './schema.mjs';
const root='https://raw.githubusercontent.com/itsforhadhasan/itsforhadhassan/main/archive/';
let cache;
export async function archiveIndex(fresh=false){
  if(!fresh && cache && Date.now()-cache.time<60000) return cache.index;
  const res=await fetch(root+'index.json?rev='+Math.floor(Date.now()/60000),{redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!res.ok) throw Error('Archive index unavailable');
  const index=await res.json();
  let total=0;
  for(const [id,n] of Object.entries(index)){
    if(!mediaPattern.test(id)||id.endsWith('.mp4')||!Number.isSafeInteger(n)||n<1||n>maxUpload)throw Error('Invalid index');
    total+=n;
  }
  if(total>backupLimit)throw Error('Invalid archive size');
  cache={index,time:Date.now()};
  return index;
}
export async function verifiedCopy(id) {
  if(!mediaPattern.test(id)||id.endsWith('.mp4'))throw Error('Not an archive file');
  const response=await fetch(root+'media/'+id,{redirect:'error',signal:AbortSignal.timeout(15000)});
  if(response.status!==200)throw Error('File not available');
  const bytes=Buffer.from(await response.arrayBuffer());
  if(bytes.length>maxUpload || createHash('sha256').update(bytes).digest('hex')!==id.split('.')[0]) throw Error('Archive mismatch');
  return bytes;
}
// Only release private duplicates after both the index and the bytes match.
export async function reconcile(index,items,remove){
  let moved=0;
  for(const {pathname,size} of items){
    if(!pathname.startsWith('media/'))continue;
    const id=pathname.slice(6);
    if(!mediaPattern.test(id)||id.endsWith('.mp4')||index[id]!==size)continue;
    try {
      const bytes=await verifiedCopy(id);
      if(bytes.length!==size)continue;
      await remove([pathname]);
      moved++;
    }catch{ /* Keep the original for the next sync. */ }
    if(moved>=20)break;
  }
  return moved;
}
