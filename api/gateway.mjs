import { publishedPage } from '../server/project-priority.mjs';
import { sendLinkCover } from '../server/link-cover.mjs';
import { get, put, head, del, list, BlobNotFoundError } from '@vercel/blob';
import { createHash } from 'node:crypto';
import { archiveIndex, verifiedCopy, reconcile } from '../server/archive.mjs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { check, initial, publicPage, validate, mediaPattern, types, fileType, maxVideo, maxUpload } from '../server/schema.mjs';
import { processVideo } from '../server/video.mjs';
import { accountRoutes, accountService } from '../server/account.mjs';
import { backupLimit, backupUsage } from '../server/schema.mjs';

const origin = 'https://forhad-hassan.vercel.app';
const path = 'portfolio/state-v1.json';
const access = {access:'private',addRandomSuffix:false};
const sha = data => createHash('sha256').update(data).digest('hex');
const account = accountService();
async function load() {
  const result = await get(path,{access:'private',useCache:false});
  if (!result) return {state:{revision:0,saved:null,draft:null,versions:[{id:1,stamp:'2026-12-24T00:00:00Z',page:initial}]}};
  return {state:await new Response(result.stream).json(),etag:result.blob.etag};
}
function editor({revision,saved,draft,versions}) {
  const published=publishedPage(versions[0]);
  return {revision,saved,draft,published,publicHash:sha(JSON.stringify(publicPage(published))),history:versions.map(({id,stamp})=>({id,stamp}))};
}
async function storage(mode='size') {
  const index=mode==='size'?null:await archiveIndex(true).catch(()=>null);
  const snapshotBytes=index?Object.values(index).reduce((n,v)=>n+v,0):null;
  const items=[];
  const stats={bytes:0,photos:0,movies:0,files:0,limit:1_000_000_000};
  let cursor;
  do {
    const result=await list({limit:1000,cursor});
    for(const item of result.blobs){
      stats.bytes+=item.size;
      if(mode==='sync') items.push(item);
      if(item.pathname.startsWith('media/')) stats.files++;
      if(item.pathname.endsWith('.mp4')) stats.movies+=item.size;
      if(/\.(webp|png|jpg)$/.test(item.pathname)) stats.photos+=item.size;
    }
    cursor=result.hasMore?result.cursor:undefined;
  } while(cursor);
  if(mode==='sync')return {moved:index?await reconcile(index,items,del):0};
  return {...stats,snapshotBytes,backupLimit,backupStatus:backupUsage(snapshotBytes)};
}
async function exists(id){
  check(typeof id==='string' && mediaPattern.test(id),'Invalid upload.');
  try {await head('media/'+id);return true}
  catch(error){if(error instanceof BlobNotFoundError){
    if(id.endsWith('.mp4'))return false;
    return !!(await archiveIndex().catch(()=>({})))[id];
  }throw error}
}
async function space(added){
  const {bytes,limit}=await storage();
  check(bytes+added<=limit*0.95,'This upload would use the storage reserve. Try a smaller file or a YouTube link.',413);
}
async function save({state,etag},{revision,action,page}) {
  check(revision===state.revision,'A newer edit exists. Reload before saving.',409);
  check(['draft','publish','discard'].includes(action),'Invalid action.');
  const stamp = new Date().toISOString();
  if(action!=='discard') {
    const files = new Set();
    validate(page,action==='publish',id=>!!files.add(id));
    const ids=[...files];
    for(let i=0;i<ids.length;i+=6) await Promise.all(ids.slice(i,i+6).map(async id=>{
      check(await exists(id),'An uploaded file is missing. Please upload it again.',409);
    }));
  }
  if(action==='publish') {
    const versions=state.versions;
    versions.unshift({id:versions[0].id+1,page,stamp});
    if(versions.length>11) versions.splice(10,versions.length-11);
  }
  state.revision++;
  state.draft=action==='draft'?page:null;
  state.saved=state.draft?stamp:null;
  try {
    await put(path,JSON.stringify(state),{...access,contentType:'application/json',...(etag?{allowOverwrite:true,ifMatch:etag}:{allowOverwrite:false})});
  } catch(e) {
    if(/precondition|already exists|etag/i.test(e.name+' '+e.message)) check(false,'Another edit was saved. Reload before saving.',409);
    throw e;
  }
  return editor(state);
}
async function bytes(name) {
  const item=await get(name,{access:'private',useCache:false});
  check(item,'File not found. Upload it again.',404);
  return Buffer.from(await new Response(item.stream).arrayBuffer());
}
const store={
  file:id=>bytes('media/'+id),
  async upload(data,video=false) {
    check(data.length<=(video?maxVideo:maxUpload),'File is too large.',413);
    const ext=video?'mp4':fileType(data);
    const id=sha(data)+'.'+ext;
    if(await exists(id)) return {id,duplicate:true};
    await space(data.length);
    await put('media/'+id,data,{...access,allowOverwrite:true,contentType:types[ext],multipart:data.length>32*1024*1024});
    return {id};
  }
};
async function serve(req,res,id) {
  check(typeof id==='string' && mediaPattern.test(id),'File not found.',404);
  let item;
  try {item=await head('media/'+id)}
  catch(error){
    if(!(error instanceof BlobNotFoundError) || id.endsWith('.mp4'))throw error;
    const bytes=await verifiedCopy(id).catch(()=>null);
    check(bytes,'Archived file temporarily unavailable.',503);
    res.setHeader('Content-Type',types[id.split('.')[1]]);
    res.setHeader('Content-Length',bytes.length);
    if(req.method==='HEAD')return res.end();
    return pipeline(Readable.from([bytes]),res);
  }
  const headers={Authorization:'Bearer '+process.env.BLOB_READ_WRITE_TOKEN};
  if(req.headers.range) headers.Range=req.headers.range;
  const response=await fetch(item.url,{headers,method:req.method,redirect:'error'});
  check(response.ok,'File unavailable.',response.status===416?416:404);
  res.statusCode=response.status;
  res.setHeader('Content-Type',types[id.split('.')[1]]);
  for(const name of ['content-range','content-length','accept-ranges']) {
    if(response.headers.has(name)) res.setHeader(name,response.headers.get(name));
  }
  if(!response.body) return res.end();
  await pipeline(response.body,res);
}
const partName=(group,index)=>{
  check(typeof group==='string' && /^[a-f0-9-]{36}$/.test(group) && Number.isInteger(index) && index>=0 && index<43,'Invalid upload.');
  return 'parts/'+group+'/'+index;
};
async function body(req) {
  const binary=req.headers['content-type']==='application/octet-stream';
  let data=req.body;
  if(data===undefined) {
    const chunks=[];
    for await(const chunk of req) chunks.push(chunk);
    data=Buffer.concat(chunks);
  }
  if(binary) {
    check(Buffer.isBuffer(data) && data.length<=3145728,'Invalid file chunk.');
    return data;
  }
  check(req.headers['content-type']?.startsWith('application/json'),'Use JSON.');
  return typeof data==='string'||Buffer.isBuffer(data)?JSON.parse(data):data;
}
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  const json=value=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value))};
  try {
    const url=new URL(req.url,origin);
    const q={...Object.fromEntries(url.searchParams),...req.query};
    const route=q.route || url.pathname.split('/')[2];
    check(process.env.BLOB_READ_WRITE_TOKEN,'Storage unavailable.',503);
    if(['GET','HEAD'].includes(req.method)) {
      check(['portfolio','media','cv'].includes(route),'Not found.',404);
      if(route==='media' && await account.signedIn(req)) return await serve(req,res,q.id);
      const version=(await load()).state.versions[0];
      const page=publicPage(publishedPage(version));
      if(route==='portfolio') {
        res.setHeader('X-Portfolio-Version', String(version.id));
        return json(page);
      }
      if(route==='cv') {
        check(!page.removed.cv,'CV unavailable.',404);
        if(!page.profile.cv) {res.writeHead(302,{Location:'/original-cv.pdf'});return res.end()}
        return await serve(req,res,page.profile.cv);
      }
      check(mediaPattern.test(q.id) && JSON.stringify(page).includes(JSON.stringify(q.id)),'File not found.',404);
      return await serve(req,res,q.id);
    }
    check(req.method==='POST' && req.headers.origin===origin && req.headers.host===new URL(origin).host && req.headers['x-portfolio-editor']==='1','Access denied.',403);
    if(accountRoutes.has(route)) {
      check(Number(req.headers['content-length'] || 0) <= 8192, 'Form is too large.', 413);
      return json(await account.handle(route,req,res,await body(req)));
    }
    check(await account.signedIn(req),'Sign in again to continue.',401);
    const data=await body(req);
    if(route==='link-cover')return await sendLinkCover(res,data.href);
    if(route==='storage') return json(await storage('report'));
    if(route==='sync-archive') return json(await storage('sync'));
    if(route==='check-file'){
      check(Number.isInteger(data.size)&&data.size>0&&data.size<=maxVideo,'Invalid file size.');
      const duplicate=await exists(data.id);
      if(!duplicate) await space(data.size*(data.size>3145728?2:1));
      return json({duplicate});
    }
    if(route==='part') {
      check(Buffer.isBuffer(data),'Invalid upload.');
      await put(partName(q.group,Number(q.index)),data,{...access,ttlDays:1,allowOverwrite:true});
      return json({ok:true});
    }
    if(route==='finish') {
      const {group,count,kind}=data;
      check(['upload','video'].includes(kind) && Number.isInteger(count) && count>0 && count<=(kind==='video'?43:2),'Invalid file.');
      const paths=Array.from({length:count},(_,i)=>partName(group,i));
      if(data.id && await exists(data.id)) {await del(paths).catch(()=>{});return json({id:data.id,duplicate:true})}
      const buffers=[];
      for(const name of paths) buffers.push(await bytes(name));
      const raw=Buffer.concat(buffers);
      if(data.id) check(sha(raw)===data.id.split('.')[0],'Upload was incomplete. Try again.');
      const result=await (kind==='video'?processVideo(store,raw):store.upload(raw));
      await del(paths).catch(()=>{});
      return json(result);
    }
    if(route==='clip') return json(await processVideo(store,data));
    if(route==='upload'||route==='video') {
      check(Buffer.isBuffer(data),'Invalid file.');
      return json(await (route==='video'?processVideo(store,data):store.upload(data)));
    }
    // Read the storage API's exact write validator before reading the document.
    // The download server can return a different HTTP ETag for compressed JSON.
    let guard;
    if(route==='save' && data.revision!==0) {
      guard=(await head(path)).etag;
      check(guard,'Version check failed. Please reload.',409);
    }
    const current=await load();
    if(guard) current.etag=guard;
    if(route==='editor') return json(editor(current.state));
    if(route==='save') return json(await save(current,data));
    if(route==='version') {
      const version=current.state.versions.find(v=>v.id===data.id);
      check(version,'Version unavailable.',404);
      return json(version.page);
    }
    check(false,'Not found.',404);
  } catch(e) {
    if(res.headersSent) return res.destroy();
    const known=Number.isInteger(e.status)&&e.status>=400&&e.status<=599 && e.constructor===Error;
    res.statusCode=known?e.status:500;
    if(!known) console.error('Portfolio request failed',e.name);
    json({error:known?e.message:'Could not complete the request. Please try again.'});
  }
}
