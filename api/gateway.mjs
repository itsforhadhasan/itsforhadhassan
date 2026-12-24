import { get, put, head, del } from '@vercel/blob';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { check, initial, publicPage, validate, mediaPattern, types, fileType, maxVideo, maxUpload } from '../server/schema.mjs';
import { processVideo } from '../server/video.mjs';
import verifier from '../server/verifier.mjs';

const origin = 'https://forhad-hassan.vercel.app';
const path = 'portfolio/state-v1.json';
const access = {access:'private',addRandomSuffix:false};
const sha = data => createHash('sha256').update(data).digest('hex');
const sign = value => createHmac('sha256',process.env.BLOB_READ_WRITE_TOKEN).update('portfolio-session:'+value).digest('hex');
const equal = (a,b) => a.length===b.length && timingSafeEqual(Buffer.from(a),Buffer.from(b));
const cookie = '__Host-portfolio=';
function session(req) {
  const token = (req.headers.cookie || '').split(/; */).find(c=>c.startsWith(cookie))?.slice(cookie.length);
  const [expiry,signature] = token?.split('.') || [];
  return Number(expiry)>Date.now() && /^[a-f0-9]{64}$/.test(signature) && equal(sign(expiry),signature);
}
async function load() {
  const result = await get(path,{access:'private',useCache:false});
  if (!result) return {state:{revision:0,saved:null,draft:null,versions:[{id:1,stamp:'2026-12-24T00:00:00Z',page:initial}]}};
  return {state:await new Response(result.stream).json(),etag:result.blob.etag};
}
function editor({revision,saved,draft,versions}) {
  return {revision,saved,draft,published:versions[0].page,history:versions.map(({id,stamp})=>({id,stamp}))};
}
async function save({state,etag},{revision,action,page}) {
  check(revision===state.revision,'A newer edit exists. Reload before saving.',409);
  check(['draft','publish','discard'].includes(action),'Invalid action.');
  const stamp = new Date().toISOString();
  if(action!=='discard') {
    const files = new Set();
    validate(page,action==='publish',id=>!!files.add(id));
    for(const id of files) await head('media/'+id);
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
    await put('media/'+id,data,{...access,allowOverwrite:true,contentType:types[ext],multipart:data.length>32*1024*1024});
    return {id};
  }
};
async function serve(req,res,id) {
  check(typeof id==='string' && mediaPattern.test(id),'File not found.',404);
  const item=await head('media/'+id);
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
    const owner=session(req);
    if(['GET','HEAD'].includes(req.method)) {
      check(['portfolio','media','cv'].includes(route),'Not found.',404);
      if(route==='media' && owner) return await serve(req,res,q.id);
      const page=publicPage((await load()).state.versions[0].page);
      if(route==='portfolio') return json(page);
      if(route==='cv') {
        check(!page.removed.cv,'CV unavailable.',404);
        if(!page.profile.cv) {res.writeHead(302,{Location:'/original-cv.pdf'});return res.end()}
        return await serve(req,res,page.profile.cv);
      }
      check(mediaPattern.test(q.id) && JSON.stringify(page).includes(JSON.stringify(q.id)),'File not found.',404);
      return await serve(req,res,q.id);
    }
    check(req.method==='POST' && req.headers.origin===origin && req.headers.host===new URL(origin).host && req.headers['x-portfolio-editor']==='1','Access denied.',403);
    if(route==='login'||route==='logout') {
      const login=route==='login';
      if(login) {
        const {key}=await body(req);
        check(typeof key==='string' && equal(sha(key),verifier),'Invalid access key.',401);
      }
      const expiry=String(Date.now()+28800000);
      res.setHeader('Set-Cookie',cookie+(login?expiry+'.'+sign(expiry):'')+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(login?28800:0));
      return json({ok:true});
    }
    check(owner,'Sign in again to continue.',401);
    const data=await body(req);
    if(route==='part') {
      check(Buffer.isBuffer(data),'Invalid upload.');
      await put(partName(q.group,Number(q.index)),data,{...access,ttlDays:1});
      return json({ok:true});
    }
    if(route==='finish') {
      const {group,count,kind}=data;
      check(['upload','video'].includes(kind) && Number.isInteger(count) && count>0 && count<=(kind==='video'?43:2),'Invalid file.');
      const paths=Array.from({length:count},(_,i)=>partName(group,i));
      const buffers=[];
      try {
        for(const name of paths) buffers.push(await bytes(name));
        const raw=Buffer.concat(buffers);
        return json(await (kind==='video'?processVideo(store,raw):store.upload(raw)));
      } finally {await del(paths).catch(()=>{})}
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
