// Run in GitHub Actions. Read only anonymous public responses. No admin tokens.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { validate, publicPage, mediaPattern, fileType, maxUpload, backupUsage, fitsArchive } from './schema.mjs';

const site='https://forhad-hassan.vercel.app';
const dest='public/published';
async function download(route,limit) {
  const response=await fetch(site+route,{redirect:'error',signal:AbortSignal.timeout(30000),cache:'no-store'});
  if(response.status!==200) throw Error('Public file not available: '+route);
  const chunks=[];
  let size=0;
  for await(const chunk of response.body){
    size+=chunk.length;
    if(size>limit) throw Error('Public file is too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function snapshot(){
  const page=JSON.parse(await download('/api/portfolio',1024*1024));
  const files=new Set();
  validate(page,true,id=>{if(!id.endsWith('.mp4'))files.add(id);return true});
  if(JSON.stringify(publicPage(page))!==JSON.stringify(page)) throw Error('Expected only published content.');
  return {json:JSON.stringify(page,null,2)+'\n',files};
}
const {json,files}=await snapshot();
// Outside public/ so the website bundle never contains the 1 GB archive.
const root='archive/media/';
await mkdir(root,{recursive:true});
await mkdir(dest,{recursive:true});
const index=JSON.parse(await readFile('archive/index.json','utf8').catch(e=>{
  if(e.code==='ENOENT')return '{}';
  throw e;
}));
let size=0;
for(const [id,n] of Object.entries(index)){
  if(!mediaPattern.test(id)||id.endsWith('.mp4')||!Number.isSafeInteger(n)||n<1||(await stat(root+id)).size!==n) throw Error('Invalid archive entry');
  size+=n;
}
const overflow=[];
// IDs are content hashes and the archive is append-only. A file that
// didn't fit on the previous run cannot fit now. Avoid downloading it again.
const previous=new Set(JSON.parse(await readFile(dest+'/overflow.json','utf8').catch(e=>{
  if(e.code==='ENOENT')return '[]';
  throw e;
})));
for (const id of files) {
  if (!mediaPattern.test(id)) throw Error('Invalid file name');
  if(index[id])continue;
  if(previous.has(id)||!fitsArchive(size,1)){overflow.push(id);continue}
  const path=root+id;
  const bytes=await download('/api/media/'+id,maxUpload);
  if(createHash('sha256').update(bytes).digest('hex')+'.'+fileType(bytes)!==id) throw Error('File mismatch');
  if(!fitsArchive(size,bytes.length)){overflow.push(id);continue}
  size+=bytes.length;
  index[id]=bytes.length;
  await writeFile(path,bytes);
}
if(json!==(await snapshot()).json) throw Error('The live page changed. Try again.');
await writeFile('archive/index.json',JSON.stringify(index,null,2)+'\n');
await writeFile(dest+'/overflow.json',JSON.stringify(overflow)+'\n');
await writeFile(dest+'/page.json',json);
if(backupUsage(size)==='warning') console.warn('::warning::Public images and PDFs use at least 80% of the backup limit.');
console.log('Public snapshot verified:',files.size,'images and PDFs.',(size/1048576).toFixed(2),'MiB');
