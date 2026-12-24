// Run in GitHub Actions. Read only anonymous public responses. No admin tokens.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises';
import { validate, publicPage, mediaPattern, fileType, maxUpload, backupUsage } from './schema.mjs';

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
await mkdir(dest+'/media',{recursive:true});
let size=0;
for (const id of files) {
  if (!mediaPattern.test(id)) throw Error('Invalid file name');
  const path=dest+'/media/'+id;
  const bytes=await readFile(path).catch(()=>download('/api/media/'+id,maxUpload));
  if(createHash('sha256').update(bytes).digest('hex')+'.'+fileType(bytes)!==id) throw Error('File mismatch');
  size+=bytes.length;
  if(backupUsage(size)==='over') throw Error('Public images and PDFs exceed 750 MiB. Reduce image sizes.');
  await writeFile(path,bytes);
}
for(const id of await readdir(dest+'/media')){
  if(mediaPattern.test(id)&&!files.has(id)) await unlink(dest+'/media/'+id);
}
if(json!==(await snapshot()).json) throw Error('The live page changed. Try again.');
await writeFile(dest+'/page.json',json);
if(backupUsage(size)==='warning') console.warn('::warning::Public images and PDFs use at least 80% of the backup limit.');
console.log('Public snapshot verified:',files.size,'images and PDFs.',(size/1048576).toFixed(2),'MiB');
