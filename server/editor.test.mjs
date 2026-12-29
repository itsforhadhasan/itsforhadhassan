import { test } from 'node:test';
import { validate, publicPage } from './schema.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Readable } from 'node:stream';
import { api } from './api.mjs';
import { initial, openStore, maxUpload, fitsArchive, backupUsage } from './content.mjs';
import { createHash } from 'node:crypto';
import { reconcile } from './archive.mjs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import {linkCover,previewURLs,publicAddress} from './link-cover.mjs';

test('preview images use a page cover first and follow relative HTTPS links',async()=>{
  const html=`<meta content="/share.jpg?a=1&amp;b=2" property="og:image">
    <meta name="twitter:image" content="http://invalid.example/insecure">
    <img alt="Cover photo" src="../banner.webp">
    <link rel="image_src" href="other.png">`;
  const link='https://example.org/client/home';
  assert.deepEqual(previewURLs(html,link),[
    'https://example.org/banner.webp','https://example.org/share.jpg?a=1&b=2','https://example.org/client/other.png'
  ]);
  const picture=await linkCover('https://example.org/old',async url=>{
    if(url.pathname==='/old')return {redirect:'/client/home'};
    if(url.href===link)return {html};
    if(url.pathname==='/banner.webp')throw Error('expired');
    return {data:Buffer.from('sample')};
  });
  assert.equal(picture.url.href,'https://example.org/share.jpg?a=1&b=2');
  assert.equal(await linkCover(link,async()=>({html:'No preview'})),null);
  assert.equal(await linkCover(link,async()=>({redirect:'/loop'})),null);
});

test('preview requests reject private addresses and unsafe URLs',async t=>{
  for(const ip of ['127.0.0.1','10.1.2.3','172.16.1.2','192.168.0.1','169.254.169.254','100.64.1.1','::1','0.0.0.0','224.0.0.1']){
    assert.equal(publicAddress(ip),false);
  }
  assert.equal(publicAddress('8.8.8.8'),true);
  let calls=0;
  const read=async()=>{calls++;return {redirect:'http://example.org/insecure'}};
  for(const href of ['file:///demo','http://example.org','https://localhost/','https://example.org:444/','https://user@example.org/']){
    assert.equal(await linkCover(href,read),null);
  }
  assert.equal(calls,0);
  assert.equal(await linkCover('https://example.org/',read),null);
  assert.equal(calls,1);
  const db=session(t);
  assert.equal((await call(db,'/api/link-cover',{href:'bad'},{origin:'https://example.org'})).statusCode,403);
  assert.equal((await call(db,'/api/link-cover',{href:'bad'})).statusCode,204);
});

test('project order and manual and automatic covers survive publishing without adding gallery items',async t=>{
  const bundle=await build({
    entryPoints:[fileURLToPath(new URL('../src/project-covers.ts',import.meta.url))],
    bundle:true,platform:'node',format:'esm',write:false,loader:{'.png':'dataurl','.jpg':'dataurl','.css':'empty'},
  });
  const {ordinal,projectCover,coverSource,reorder}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const db=session(t);
  const page=structuredClone(initial);
  const before=page.projects.map(p=>p.name);
  const file=id=>'/media/'+id;
  for(const p of page.projects){
    p.coverRemoved=true;
    assert.ok(projectCover(p,file).startsWith('data:image/'));
  }
  const client=page.projects[0];
  assert.equal(coverSource(client),'https://www.facebook.com/amarsalonERP');
  assert.equal(coverSource(page.projects[1]),'https://www.facebook.com/sinodtechbd');
  assert.deepEqual([1,2,3,4,11,12,13,21,22,23].map(ordinal),['1st','2nd','3rd','4th','11th','12th','13th','21st','22nd','23rd']);
  const order=reorder(page.projects,2,0);
  assert.deepEqual(page.projects.map(p=>p.name),before);
  assert.deepEqual(reorder(order,0,2),page.projects);
  page.projects=order;
  client.coverSource='https://example.org/brand';
  const image=db.upload(readFileSync(new URL('../public/intro-cover.jpg',import.meta.url))).id;
  client.linkCover={href:client.coverSource,id:image};
  assert.equal(projectCover(client,file),file(image));
  assert.equal(projectCover({...client,coverSource:'https://example.org/new'},file),'');
  client.coverImage=db.upload(readFileSync(new URL('../public/sinodtech-victory-day.jpg',import.meta.url))).id;
  db.change({revision:0,action:'publish',page});
  const live=db.read();
  assert.deepEqual(live.projects.map(p=>p.name),[before[2],before[0],before[1],before[3]]);
  assert.equal(projectCover(live.projects[1],file),file(client.coverImage));
  assert.equal(live.projects[1].images.length,0);
  client.coverImage='';
  db.change({revision:1,action:'publish',page});
  assert.equal(projectCover(db.read().projects[1],file),file(image));
  client.coverSource='javascript:bad';
  assert.throws(()=>db.change({revision:2,action:'publish',page}));
  client.coverSource=client.linkCover.href;
  client.linkCover.id='missing.webp';
  assert.throws(()=>db.change({revision:2,action:'publish',page}));
});


test('release a private duplicate only after the GitHub bytes match', async t=>{
  const bytes=Buffer.from('archive fixture');
  const id=createHash('sha256').update(bytes).digest('hex')+'.webp';
  const index={[id]:bytes.length};
  const files=[{pathname:'media/'+id,size:bytes.length}];
  const removed=[];
  const remove=async paths=>removed.push(...paths);
  const original=globalThis.fetch;
  t.after(()=>{globalThis.fetch=original});
  globalThis.fetch=async()=>new Response('different bytes');
  await reconcile(index,files,remove);
  assert.deepEqual(removed,[]);
  globalThis.fetch=async()=>new Response(bytes);
  await reconcile({},files,remove);
  assert.deepEqual(removed,[]);
  await reconcile(index,files,remove);
  assert.deepEqual(removed,['media/'+id]);
});

test('each project gets one gallery with media, categories and unique main links', async()=>{
  const bundle=await build({
    entryPoints:[fileURLToPath(new URL('../src/project-view.ts',import.meta.url))],
    bundle:true,platform:'node',format:'esm',write:false,loader:{'.png':'dataurl','.jpg':'dataurl','.css':'empty'},
  });
  const {workForDisplay,shortDescription}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const show=p=>workForDisplay(p,initial.removed.posts,id=>'/file/'+id);
  const [salon,reel,care,health]=structuredClone(initial.projects);
  const first=show(salon);
  assert.equal(first.work.entries.filter(r=>r.category==='Product posts').length,5);
  assert.equal(first.work.entries.filter(r=>r.category==='Memes').length,5);
  assert.equal(first.work.entries.filter(r=>r.folder==='links').length,2);
  assert.ok(first.links.every(link=>link.href.startsWith('https://')));
  reel.video='https://www.facebook.com/reel/123456';
  const before=structuredClone(reel);
  const second=show(reel);
  assert.deepEqual(second.work.entries.map(r=>[r.folder,r.category]),[['videos','Facebook Reels'],['videos','Facebook Reels']]);
  assert.equal(second.work.entries[1].preview,'./sinodtech-victory-day.jpg');
  assert.deepEqual(reel,before);
  reel.video=reel.href;
  assert.equal(show(reel).work.entries.length,1);
  assert.equal(show(care).work.entries[0].category,'Figma');
  assert.equal(show(health).work.entries[0].category,'GitHub');
  assert.ok(initial.projects.every(p=>shortDescription(p).length>10 && shortDescription(p).length<=210));

  const custom={...health,illustration:'custom',name:'New',href:'https://youtu.be/abcdefghijk',
    video:'yt:abcdefghijk',description:'A short description. '+('word '.repeat(80)),
    links:[{href:'https://example.org/a.mp3',label:'Clip'}],
    work:{cover:-1,images:null,videos:['Interviews'],audio:['Music'],entries:[
      {kind:'video',folder:'videos',index:0,category:'Interviews'},
      {kind:'link',folder:'audio',index:0,category:'Music'}
    ]}};
  assert.deepEqual(show(custom).work.entries.map(r=>r.category),['Interviews','Music']);
  assert.equal(shortDescription(custom),'A short description.');
  custom.href='https://example.org/new';
  assert.equal(show(custom).work.entries.at(-1).folder,'links');
  assert.equal(custom.work.entries.length,2);
  custom.href='javascript:invalid';
  assert.equal(show(custom).work.entries.length,2);
});

test('audio links keep their own categories across draft, publish and removal',t=>{
  const db=session(t);
  const page=structuredClone(initial);
  const project=page.projects.at(-1);
  const link={label:'Voice sample',href:'https://example.org/sample.mp3?version=1'};
  const entry={kind:'link',index:0,folder:'audio',category:'Voiceovers'};
  project.links=[link];
  project.work={images:null,videos:[],audio:['Voiceovers','Unused'],entries:[entry],cover:-1};
  db.change({revision:0,action:'draft',page});
  assert.ok(!db.read().projects.at(-1).links);
  db.change({revision:1,action:'publish',page});
  const live=db.read().projects.at(-1);
  assert.deepEqual(live.links,[link]);
  assert.deepEqual(live.work.audio,['Voiceovers']);
  assert.deepEqual(live.work.entries,[entry]);
  assert.equal(live.href,project.href);
  entry.folder='other';
  assert.throws(()=>db.change({revision:2,action:'publish',page}));
  entry.folder='audio';
  link.href='javascript:alert(1)';
  assert.throws(()=>db.change({revision:2,action:'publish',page}));
  project.links=[];
  project.work.entries=[];
  db.change({revision:2,action:'publish',page});
  assert.equal(db.read().projects.at(-1).work.audio,null);
});

test('link-only projects accept multiple HTTPS links and reject unsafe links',t=>{
  const db=session(t);
  const page=structuredClone(initial);
  const project=page.projects[0];
  project.links=[{label:'View folder',href:'https://example.org/work'}];
  project.description='';
  project.video='https://example.org/video';
  db.change({revision:0,action:'publish',page});
  assert.deepEqual(db.read().projects[0].links,project.links);
  project.links[0].href='javascript:alert(1)';
  assert.throws(()=>db.change({revision:1,action:'publish',page}));
});

test('snapshot warning and limit apply to the exact byte count', () => {
  const mib = 1000000;
  assert.ok(fitsArchive(999999999,1));
  assert.equal(fitsArchive(999999999,2),false);
  assert.equal(backupUsage(800*mib - 1), 'ok');
  assert.equal(backupUsage(800*mib), 'warning');
  assert.equal(backupUsage(1000*mib), 'warning');
  assert.equal(backupUsage(1000*mib + 1), 'over');
});

const origin = 'http://127.0.0.1:4180';
const host = new URL(origin).host;
const headers = { host, origin, 'x-portfolio-editor':'1', 'content-type':'application/json', 'sec-fetch-site':'same-origin' };
function session(t) {
  const store = openStore(':memory:');
  t.after(() => store.close());
  return store;
}
async function call(store, url, data, custom = {}) {
  const upload = Buffer.isBuffer(data);
  const req = Object.assign(Readable.from(data ? [upload ? data : Buffer.from(JSON.stringify(data))] : []), {
    method:data ? 'POST' : 'GET', url, headers:{...headers,...(upload ? {'content-type':'application/octet-stream'} : {}),...custom},
  });
  const res = { statusCode:200, headers:{}, setHeader(k,v) { this.headers[k]=v; },
    end(data) { this.result = typeof data === 'string' ? JSON.parse(data) : data; } };
  await api(store, origin)(req,res,()=>{res.pass=true;});
  return res;
}

test('YouTube IDs work in both video slots and cannot carry custom embed URLs', t => {
  const db=session(t);
  const page=structuredClone(initial);
  page.film.video='yt:A1b2C3d4e5z';
  page.projects[0].video='yt:0123-5678_A';
  db.change({revision:0,action:'publish',page});
  assert.equal(db.read().film.video,page.film.video);
  assert.equal(db.read().projects[0].video,page.projects[0].video);
  page.removed.video=true;
  page.projects[0].videoRemoved=true;
  db.change({revision:1,action:'publish',page});
  assert.equal(db.read().film.video,'');
  assert.equal(db.read().projects[0].video,'');
  for(const id of ['yt:short','javascript:alert(1)','yt:A1b2C3d4e5z?x=1']){
    page.film.video=id;
    assert.throws(()=>db.change({revision:2,action:'publish',page}));
  }
});

test('draft survives a database restart and stays out of the public page', t => {
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-test-'));
  const path = join(dir, 'test.sqlite');
  let db = openStore(path);
  t.after(()=>{ db.close(); rmSync(dir,{recursive:true,force:true}); });
  const page = structuredClone(initial);
  page.profile.name = 'Test name';
  db.change({revision:0,action:'draft',page}); db.close();
  db = openStore(path);
  assert.deepEqual(db.read(),initial);
  assert.deepEqual(db.state().draft,page);
  assert.equal(db.change({revision:1,action:'discard'}).draft,null);
  assert.deepEqual(db.read(),initial);
});

test('publish, hide, reorder, add and restore without editing any source files', async t => {
  const db = session(t);
  const p = (await call(db,'/api/editor',{})).result.published;
  p.projects.reverse();
  p.projects[1].visible=false;
  p.projects.unshift({...p.projects[0],illustration:'custom',name:'New project',href:''});
  p.job.company='Example';
  p.skillGroups.push({name:'Test',skills:'Writing'});
  const saved = await call(db,'/api/save',{page:p,revision:0,action:'publish'});
  assert.equal(saved.statusCode,200);
  const publicPage = (await call(db,'/api/portfolio')).result;
  assert.equal(publicPage.job.company,'Example');
  assert.deepEqual(publicPage.projects.map(p=>p.name),['New project','Health Chain',initial.projects[1].name,initial.projects[0].name]);
  assert.equal(saved.result.published.projects.length,5);
  assert.deepEqual(saved.result.history.map(v=>v.id),[2,1]);
  const page = (await call(db,'/api/version',{id:1})).result;
  db.change({page,action:'publish',revision:1});
  assert.deepEqual(db.read(),initial);
});

test('a second tab cannot overwrite a newer change', async t=>{
  const db = session(t);
  const save = {revision:0,action:'draft',page:initial};
  assert.equal((await call(db,'/api/save',save)).statusCode,200);
  assert.equal((await call(db,'/api/save',save)).statusCode,409);
  assert.equal(db.state().revision,1);
});

test('CV path stays the same, uploaded images and PDF round-trip intact', async t=>{
  const db = session(t);
  const page = structuredClone(initial);
  const image = readFileSync(new URL('../public/amar-salon/p01.webp',import.meta.url));
  const pdf = readFileSync(new URL('../public/Forhad-Hassan-CV.pdf',import.meta.url));
  page.profile.photo=(await call(db,'/api/upload',image)).result.id;
  page.projects[0].images.push(page.profile.photo);
  page.profile.cv=(await call(db,'/api/upload',pdf)).result.id;
  const cv='/Forhad-Hassan-CV.pdf';
  db.change({revision:0,action:'draft',page});
  assert.equal((await call(db,cv)).pass,true);
  db.change({revision:1,action:'publish',page});
  const response=await call(db,cv);
  assert.deepEqual(response.result,pdf);
  assert.equal(response.headers['Content-Type'],'application/pdf');
  assert.equal((await call(db,cv+'?original=1')).pass,true);
  const photo=await call(db,'/api/media/'+page.profile.photo);
  assert.deepEqual(photo.result,image);
  assert.equal(photo.headers['Content-Type'],'image/webp');
  assert.equal((await call(db,'/api/media/bad-file')).statusCode,404);
});

test('reject invalid uploads, unsafe links and broken data without changing the page', async t=>{
  const db = session(t);
  for (const file of [Buffer.from('<svg/>'),Buffer.alloc(maxUpload+1)]) {
    const res = await call(db,'/api/upload',file);
    assert.ok(res.statusCode>=400);
  }
  for(const change of [
    p=>p.contacts[0].href='javascript:alert(1)', p=>p.projects[0].href='//example.org',
    p=>p.profile.cv='a'.repeat(64)+'.pdf', p=>p.profile.name='', p=>p.email='bad',
    p=>p.job.url='http://example.org', p=>p.projects[0].images=Array(11).fill('x'), p=>p.about=null,
  ]){
    const page=structuredClone(initial); change(page);
    assert.equal((await call(db,'/api/save',{action:'publish',revision:0,page})).statusCode,400);
  }
  assert.equal(db.state().revision,0);
  assert.deepEqual(db.read(),initial);
});

test('untrusted origins, host headers and GET requests cannot edit the database', async t=>{
  const db=session(t);
  for (const custom of [{host:'example.org'},{origin:'https://example.org'},{'x-portfolio-editor':undefined},{'sec-fetch-site':'cross-site'}]){
    assert.equal((await call(db,'/api/editor',{},custom)).statusCode,403);
  }
  assert.equal((await call(db,'/api/save')).statusCode,405);
  assert.equal((await call(db,'/api/editor')).statusCode,405);
  assert.equal(db.state().revision,0);
});

test('keep the original plus the ten most recent versions', t=>{
  const db=session(t);
  for(let revision=0; revision<15;revision++) db.change({revision,action:'publish',page:initial});
  assert.deepEqual(db.state().history.map(v=>v.id), [16,15,14,13,12,11,10,9,8,7,1]);
  assert.deepEqual(db.version(1),initial);
});

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { rangeFor } from './video.mjs';

test('older drafts, published data and history gain media fields without losing edits', t => {
  const dir=mkdtempSync(join(tmpdir(),'portfolio-upgrade-'));
  const path=join(dir,'old.sqlite');
  openStore(path).close();
  const legacy=structuredClone(initial);
  delete legacy.film; delete legacy.salon; delete legacy.removed;
  legacy.projects.forEach(p=>{delete p.video;delete p.videoRemoved;delete p.coverRemoved;delete p.removedImages;});
  legacy.profile.name='Saved profile';
  const db=new DatabaseSync(path);
  db.prepare('UPDATE versions SET page=? WHERE id=1').run(JSON.stringify(legacy));
  legacy.profile.name='Unpublished';
  db.prepare('UPDATE editor SET draft=? WHERE id=1').run(JSON.stringify(legacy));
  db.close();
  const store=openStore(path);
  t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
  assert.equal(store.state().draft.profile.name,'Unpublished');
  assert.equal(store.read().profile.name,'Saved profile');
  assert.equal(store.version(1).projects[0].video,'');
  const page=store.state().draft;
  assert.deepEqual(page.film,initial.film);
  assert.deepEqual(page.removed,initial.removed);
  assert.deepEqual(page.projects,initial.projects);
  assert.equal(page.salon.length,10);
  store.change({action:'publish',revision:0,page});
  assert.equal(store.read().profile.name,'Unpublished');
});

test('photo changes use the current draft and roll back with the page',async t=>{
  const db=session(t);
  const page=structuredClone(initial);
  const id=db.upload(readFileSync(new URL('../public/intro-cover.jpg',import.meta.url))).id;
  page.film.poster=id;page.salon[4]=id;page.profile.photo=id;page.projects[1].images=[id];
  db.change({action:'draft',revision:0,page});
  assert.deepEqual(db.read(),initial);
  db.change({action:'publish',revision:1,page});
  assert.deepEqual(db.read(),page);
  db.change({action:'publish',revision:2,page:db.version(1)});
  assert.deepEqual(db.read(),initial);
  assert.equal(db.version(2).salon[4],id);
});

test('video ranges handle seeking, suffixes and invalid requests',()=>{
  assert.deepEqual(rangeFor('bytes=3-6',10),[3,6]);
  assert.deepEqual(rangeFor('bytes=2-',10),[2,9]);
  assert.deepEqual(rangeFor('bytes=-20',10),[0,9]);
  assert.deepEqual(rangeFor('bytes=-4',10),[6,9]);
  for(const value of ['bytes=10-','bytes=3-1','bytes=1-2,4-6','bytes=-','bad']) assert.equal(rangeFor(value,10),null);
});

test('video API rejects bad media, paths and clip times',async t=>{
  const db=session(t);
  const clip={id:'',start:2,end:3,mute:true};
  for(const input of [{...clip, id:'../video.mp4'},{...clip,start:-1},{...clip,start:9},{...clip,mute:'no'}])
    assert.equal((await call(db,'/api/clip',input)).statusCode,400);
  assert.equal((await call(db,'/api/video',Buffer.from('not a movie'))).statusCode,400);
  assert.equal((await call(db,'/api/video',Buffer.from('not a movie'),{origin:'https://example.org'})).statusCode,403);
  const page=structuredClone(initial);
  page.film.video=db.upload(readFileSync(new URL('../public/intro-cover.jpg',import.meta.url))).id;
  assert.equal((await call(db,'/api/save',{action:'publish',revision:0,page})).statusCode,400);
  assert.deepEqual(db.read(),initial);
});

test('cut the introduction, replace a video, mute the new clip, seek and restore',async t=>{
  const db=session(t);
  const dir=mkdtempSync(join(tmpdir(),'portfolio-clip-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  function probe(bytes) {
    const name=join(dir,'clip.mp4');
    writeFileSync(name,bytes);
    return JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','format=duration:stream=codec_type','-of','json',name],{encoding:'utf8',windowsHide:true}));
  }
  const cut=await call(db,'/api/clip',{id:'',start:3,end:4.4,mute:false});
  assert.equal(cut.statusCode,200,cut.result.error);
  const data=db.file(cut.result.id);
  assert.ok(probe(data).streams.some(s=>s.codec_type==='audio'));
  const uploaded=await call(db,'/api/video',data);
  assert.equal(uploaded.result.id,cut.result.id);
  const muted=await call(db,'/api/clip',{id:uploaded.result.id,start:.2,end:1,mute:true});
  assert.equal(muted.statusCode,200,muted.result.error);
  const id=muted.result.id;
  const bytes=db.file(id), info=probe(bytes);
  assert.ok(Math.abs(Number(info.format.duration)-.8)<.1);
  assert.deepEqual(info.streams.map(s=>s.codec_type),['video']);
  const page=structuredClone(initial);
  page.film.video=id;page.projects[1].video=uploaded.result.id;
  db.change({action:'publish',revision:0,page});
  assert.deepEqual(db.read(),page);
  const range=await call(db,'/api/media/'+id,null,{range:'bytes=5-17'});
  assert.equal(range.statusCode,206);
  assert.equal(range.headers['Content-Type'],'video/mp4');
  assert.equal(range.headers['Content-Range'],'bytes 5-17/'+bytes.length);
  assert.deepEqual(range.result,bytes.subarray(5,18));
  assert.equal((await call(db,'/api/media/'+id,null,{range:'bytes=100000000-'})).statusCode,416);
  const hidden=structuredClone(page);
  hidden.removed.video=true;
  hidden.projects[1].videoRemoved=true;
  db.change({action:'publish',revision:1,page:hidden});
  assert.equal(db.read().film.video,'');
  assert.equal(db.read().projects[1].video,'');
  const restored=db.state().published;
  restored.removed.video=false;
  restored.projects[1].videoRemoved=false;
  db.change({action:'publish',revision:2,page:restored});
  assert.deepEqual(db.read(),page);
  db.change({action:'publish',revision:3,page:db.version(1)});
  assert.deepEqual(db.read(),initial);
});

test('remove and restore photos, covers and the CV without losing the saved files',async t=>{
  const db=session(t);
  const page=structuredClone(initial);
  const image=db.upload(readFileSync(new URL('../public/intro-cover.jpg',import.meta.url))).id;
  const pdf=db.upload(readFileSync(new URL('../public/Forhad-Hassan-CV.pdf',import.meta.url))).id;
  page.profile.photo=image;page.profile.cv=pdf;page.film.poster=image;
  page.salon[0]=image;
  page.projects[0].images=[image];
  db.change({revision:0,action:'publish',page});
  const before=structuredClone(page);
  Object.assign(page.removed,{photo:true,cv:true,poster:true,video:true});
  page.removed.posts[0]=true;
  page.projects[0].images=[];
  page.projects[0].removedImages=[{id:image,index:0}];
  page.projects[0].coverRemoved=true;
  db.change({revision:1,action:'draft',page});
  assert.deepEqual(db.read(),before);
  db.change({revision:2,action:'publish',page});
  const view=db.read();
  assert.equal(view.profile.photo,'');
  assert.equal(view.profile.cv,'');
  assert.equal(view.film.poster,'');
  assert.equal(view.salon[0],'');
  assert.deepEqual(view.projects[0].removedImages,[]);
  assert.equal((await call(db,'/Forhad-Hassan-CV.pdf')).statusCode,404);
  const restored=db.state().published;
  assert.deepEqual(restored,page);
  const item=restored.projects[0].removedImages.pop();
  restored.projects[0].images.splice(item.index,0,item.id);
  restored.projects[0].coverRemoved=false;
  restored.removed=structuredClone(initial.removed);
  db.change({revision:3,action:'publish',page:restored});
  assert.deepEqual(db.read(),before);
  assert.deepEqual((await call(db,'/Forhad-Hassan-CV.pdf')).result,db.file(pdf));
});
test('new salon posts and video links stay in the draft until publish',t=>{
  const db=session(t);
  const page=structuredClone(initial);
  const salon=p=>p.projects.find(item=>item.illustration==='amar-salon');
  const project=salon(page);
  const image=db.upload(readFileSync(new URL('../public/intro-cover.jpg',import.meta.url))).id;
  project.images=[image];
  project.memeImages=[image];
  project.video='yt:A1b2C3d4e5z';
  project.extraVideos=['https://example.org/reel','yt:Z9q8L7b6A5w'];
  db.change({revision:0,action:'draft',page});
  assert.deepEqual(db.read(),initial);
  db.change({revision:1,action:'publish',page});
  assert.deepEqual(salon(db.read()),project);
  assert.deepEqual(db.read().salon,initial.salon);
  project.images=[];
  project.removedImages=[{id:image,index:0}];
  project.videoRemoved=true;
  db.change({revision:2,action:'publish',page});
  const visible=salon(db.read());
  assert.deepEqual(visible.memeImages,[]);
  assert.equal(visible.video,'https://example.org/reel');
  assert.deepEqual(visible.extraVideos,['yt:Z9q8L7b6A5w']);
  assert.deepEqual(salon(db.state().published),project);
});

test('project video and post fields reject bad links, duplicates and unrelated media',async t=>{
  const db=session(t);
  for (const change of [
    p=>p.extraVideos=['javascript:alert(1)'],
    p=>p.extraVideos=['https://user:pass@example.org/video'],
    p=>p.extraVideos=['yt:short'],
    p=>p.extraVideos=[p.video],
    p=>p.extraVideos=['https://example.org/1','https://example.org/1'],
    p=>p.extraVideos=Array.from({length:10},(_,n)=>'https://example.org/'+n),
    p=>p.memeImages=['not-in-the-gallery'],
  ]) {
    const page=structuredClone(initial);
    const project=page.projects.find(item=>item.illustration==='amar-salon');
    project.video='yt:A1b2C3d4e5z';
    change(project);
    assert.equal((await call(db,'/api/save',{revision:0,page,action:'draft'})).statusCode,400);
  }
  assert.deepEqual(db.read(),initial);
});

test('removing a category removes its work only from the selected folder',async t=>{
  // Exercise the same TypeScript operations as the editor, then verify the saved public page.
  const bundle=await build({
    entryPoints:[fileURLToPath(new URL('../src/work-library.ts',import.meta.url))],
    bundle:true,platform:'node',format:'esm',write:false,
  });
  const {library,removeWork}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const db=session(t);
  const page=structuredClone(initial);
  const client=value=>value.projects.find(project=>project.illustration==='amar-salon');
  const project=client(page);
  const image=db.upload(readFileSync(new URL('../public/intro-cover.jpg',import.meta.url))).id;
  const other=db.upload(readFileSync(new URL('../public/sinodtech-victory-day.jpg',import.meta.url))).id;
  const work=project.work=library(project,page.removed.posts);
  work.images.push('abc','Empty');
  work.videos.push('abc','Reels');
  work.entries[2].category='abc';
  project.images=[image,image,other];
  work.cover=1;
  project.links=[{label:'Delete',href:'https://example.org/a'},{label:'Keep',href:'https://example.org/b'}];
  project.video='https://example.org/first';
  project.extraVideos=['https://example.org/second','https://example.org/third'];
  work.entries.push(
    {kind:'image',folder:'images',index:0,category:'abc'},
    {kind:'link',folder:'images',index:0,category:'abc'},
    {kind:'image',folder:'images',index:1,category:''},
    {kind:'link',folder:'videos',index:1,category:'Reels'},
    {kind:'image',folder:'images',index:2,category:'abc'},
    {kind:'video',folder:'videos',index:0,category:'abc'},
    {kind:'video',folder:'videos',index:1,category:'Reels'},
    {kind:'video',folder:'videos',index:2,category:'abc'}
  );
  db.change({revision:0,action:'publish',page});
  const remove=(folder,category)=>{
    const result=removeWork(project,project.work,page.removed,{folder,category});
    Object.assign(project,result.project);
    page.removed=result.removed;
  };
  assert.throws(()=>remove('images',''));
  remove('images','Empty');
  assert.deepEqual(project.images,[image,image,other]);
  const reset=removeWork(project,{...project.work,cover:2},page.removed,{folder:'images',category:'abc'});
  assert.equal(reset.project.work.cover,-1);
  remove('images','abc');
  db.change({revision:1,action:'draft',page});
  assert.equal(client(db.read()).images.length,3);
  db.change({revision:2,action:'publish',page});
  const publicClient=client(db.read());
  assert.deepEqual(publicClient.images,[image]);
  assert.equal(publicClient.work.cover,0);
  assert.equal(publicClient.links[0].label,'Keep');
  assert.equal(publicClient.work.entries.filter(ref=>!ref.category).length,1);
  assert.equal(publicClient.work.entries.filter(ref=>ref.category==='abc').length,2);
  assert.equal(db.read().removed.posts[2],true);
  assert.deepEqual(publicClient.removedImages,[]);
  assert.deepEqual(project.removedImages.map(v=>v.id),[image,other]);
  remove('videos','abc');
  db.change({revision:3,action:'publish',page});
  assert.equal(client(db.read()).video,'https://example.org/second');
  assert.deepEqual(client(db.read()).extraVideos,[]);
  remove('videos','Reels');
  db.change({revision:4,action:'publish',page});
  assert.equal(client(db.read()).video,'');
  assert.deepEqual(client(db.read()).links,[]);
  assert.equal(client(db.read()).work.entries.length,10);
});

test('client folders preserve old posts, mixed work order, draft privacy and independent covers',t=>{
  const db=session(t);
  const page=structuredClone(initial);
  const client=p=>p.projects.find(item=>item.illustration==='amar-salon');
  const p=client(page);
  const photo=db.upload(readFileSync(new URL('../public/intro-cover.jpg',import.meta.url))).id;
  p.images=[photo];
  p.links=[{label:'More work',href:'https://example.org/design/spring?item=1'}];
  p.video='yt:A1b2C3d4e5z';
  p.work={images:['Designs','Empty draft category'],videos:['Reels'],cover:-1,entries:[
    ...page.salon.map((_,index)=>({kind:'post',index,folder:'images',category:''})),
    {kind:'video',index:0,folder:'videos',category:'Reels'},
    {kind:'link',index:0,folder:'images',category:'Designs'},
    {kind:'image',index:0,folder:'images',category:'Designs'}
  ]};
  db.change({revision:0,action:'draft',page});
  assert.deepEqual(db.read(),initial);
  db.change({revision:1,action:'publish',page});
  const published=client(db.read());
  assert.deepEqual(published.work.entries,p.work.entries);
  assert.deepEqual(published.work.images,['Designs']);
  assert.deepEqual(client(db.state().published).work,p.work);
  assert.equal(published.work.cover,-1);
  assert.equal(published.links[0].href,p.links[0].href);
  assert.deepEqual(published.images,[photo]);
  assert.deepEqual(db.read().salon,initial.salon);
  page.removed.posts[3]=true;
  p.work.entries=p.work.entries.filter(ref=>ref.kind!=='post'||ref.index!==3);
  p.work.cover=0;
  db.change({revision:2,action:'publish',page});
  assert.equal(client(db.read()).work.entries.length,12);
  assert.equal(client(db.read()).work.cover,0);
});

test('work folders accept more than ten items and reject stale or mismatched references',async t=>{
  const db=session(t);
  const page=structuredClone(initial);
  const p=page.projects.find(item=>item.illustration==='victory-day');
  p.links=Array.from({length:14},(_,i)=>({href:'https://example.org/'+i,label:'Design '+i}));
  p.work={images:['Brand'],videos:null,cover:-1,entries:p.links.map((_,index)=>({kind:'link',index,category:'Brand',folder:'images'}))};
  for(const edit of [
    w=>w.entries.pop(),w=>w.entries[0].index=1,w=>w.entries[0].kind='image',
    w=>w.entries[0].category='unknown',w=>w.entries[0].folder='videos',
    w=>w.images.push('brand'),w=>w.cover=0,w=>w.entries[0].href='javascript:alert(1)',
  ]){
    const copy=structuredClone(page);
    edit(copy.projects.find(item=>item.illustration==='victory-day').work);
    assert.equal((await call(db,'/api/save',{revision:0,page:copy,action:'draft'})).statusCode,400);
  }
  assert.deepEqual(db.read(),initial);
  db.change({revision:0,action:'publish',page});
  assert.deepEqual(db.read(),page);
});

test('removed items require valid flags and recoverable files',async t=>{
  const db=session(t);
  for (const change of [
    p=>p.removed.photo='false',p=>p.removed.posts.pop(),p=>p.removed.posts[0]=null,
    p=>p.projects[0].videoRemoved=1, p=>p.projects[1].removedImages.push({id:'missing',index:0}),
  ]) {
    const page=structuredClone(initial);
    change(page);
    assert.equal((await call(db,'/api/save',{revision:0,page,action:'draft'})).statusCode,400);
  }
  assert.deepEqual(db.read(),initial);
});

test('Why hire me supports legacy pages, private drafts and flexible card counts',()=>{
  const page=structuredClone(initial);
  const check=publish=>validate(page,publish,()=>true);
  check(true);
  assert(!('hireNotes' in publicPage(page)));
  page.hireNotes=Array.from({length:5},(_,i)=>['Topic','Card '+i,'Text']);
  check(true);
  assert.deepEqual(publicPage(page).hireNotes,page.hireNotes);
  page.hireNotes[0][1]='';
  check(false);
  assert.throws(()=>check(true),/card 1 title/);
  page.hireNotes[0][1]='a'.repeat(73);
  assert.throws(()=>check(false),/length/);
  page.hireNotes[0]=['A','B','C','D'];
  assert.throws(()=>check(false),/Check card/);
  page.hireNotes.shift();
  check(true);
  page.hireNotes=[];
  assert.throws(()=>check(false),/at least one/);
  delete page.hireNotes;
  page.invalid=true;
  assert.throws(()=>check(false),/unexpected format/);
});


function sampleAdPage(){
  const page=structuredClone(initial);
  page.paidMedia={title:'Paid media & growth',workflows:['Meta Ads','Google Ads'].map(platform=>({
    platform,heading:'',intro:'My approach to '+platform,steps:[
      {category:'Tracking',title:'Events',description:'Check a lead',cta:'Discuss',href:'#contact'},
      {category:'Creative',title:'Copy',description:'Write a headline',cta:'Work',href:'https://example.com/work'}
    ]
  }))};
  return page;
}

test('Ad workflows and other section edits follow the draft and publication flow',t=>{
  const db=session(t),page=sampleAdPage();
  page.slides=['Web\nDevelopment'];
  page.workAreas='Marketing, Sales';
  page.labels={work:'My work',experience:'Work'};
  page.skillGroups[0].card={title:'Marketing',description:'Search campaigns',tags:'SEO'};
  page.hireNotes=[['Web','Development','Apps']];
  db.change({revision:0,action:'draft',page});
  assert.deepEqual(db.read(),initial);
  db.change({revision:1,action:'publish',page});
  assert.deepEqual(db.read(),page);
  assert.deepEqual(publicPage(page).paidMedia.workflows.map(w=>w.platform),['Meta Ads','Google Ads']);
  page.paidMedia.workflows.reverse();
  page.paidMedia.workflows[0].steps.shift();
  db.change({revision:2,action:'publish',page});
  assert.deepEqual(db.read().paidMedia,page.paidMedia);
  validate(initial,true,()=>true);
});

test('Workflows accept incomplete drafts and reject invalid published data',()=>{
  for(const change of [
    w=>w[0].platform='  ',w=>w[1].platform=' meta ads ',w=>w[0].intro='',
    w=>w[0].steps[0].category='ALL',w=>w[0].steps[0].title='',w=>w[0].steps[0].href=''
  ]){
    const page=sampleAdPage();
    change(page.paidMedia.workflows);
    validate(page,false,()=>true);
    assert.throws(()=>validate(page,true,()=>true));
  }
  const page=sampleAdPage();
  Object.assign(page.paidMedia.workflows[0].steps[0],{cta:'',href:''});
  validate(page,true,()=>true);
});

test('Workflow fields, link types and list sizes are checked on save',()=>{
  for(const change of [
    p=>p.paidMedia=null,p=>p.paidMedia.workflows=[],p=>p.paidMedia.workflows[0].steps=[],
    p=>p.paidMedia.workflows[0].steps[0].unexpected=true,
    p=>p.paidMedia.workflows[0].steps[0].title='a'.repeat(81),
    p=>p.paidMedia.workflows[0].steps=Array(21).fill(p.paidMedia.workflows[0].steps[0]),
    p=>p.slides=Array(6).fill('Title'),p=>p.labels={unexpected:'test'},
    p=>p.skillGroups[0].card={title:'x',description:'x',tags:[]},
    ...['javascript:void(0)','//example.com','https://user:pass@example.com','./intro/','data:text/html,hello','#not a section'].map(url=>p=>p.paidMedia.workflows[0].steps[0].href=url)
  ]){
    const page=sampleAdPage();
    change(page);
    assert.throws(()=>validate(page,false,()=>true));
  }
});

test('Project backgrounds have stable defaults, readable text and a separate clear option',async()=>{
  const bundle=await build({
    entryPoints:[fileURLToPath(new URL('../src/project-color.ts',import.meta.url))],
    bundle:true,platform:'node',format:'esm',write:false,
  });
  const {projectColor,projectPaint,palette}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const page=structuredClone(initial);
  const defaults=page.projects.map(projectColor);
  assert.equal(new Set(defaults).size,4);
  assert(defaults.every(color=>Object.values(palette).includes(color)));
  page.projects.reverse();
  page.projects[0].name='New name';
  assert.deepEqual(page.projects.map(projectColor),defaults.reverse());
  const custom={...page.projects[0],illustration:'custom'};
  assert.equal(projectColor(custom),palette.Stone);
  custom.backgroundColor='#101828';
  assert.deepEqual(projectPaint(custom),{backgroundColor:'#101828',color:'#FFFFFF'});
  custom.backgroundColor='#FeDcBa';
  assert.equal(projectPaint(custom).color,'#141822');
  custom.backgroundColor='';
  assert.equal(projectPaint(custom).backgroundColor,'transparent');
  delete custom.backgroundColor;
  assert.equal(projectColor(custom),palette.Stone);
  custom.backgroundColor='url(invalid)';
  assert.equal(projectColor(custom),palette.Stone);
});

test('Project color changes, removals and resets survive publishing and reordering',t=>{
  const db=session(t);
  const page=structuredClone(initial);
  const added={...page.projects[0],illustration:'custom',href:'https://example.com',name:'New project',backgroundColor:'#001a36'};
  page.projects[0].backgroundColor='#d7e2fb';
  page.projects.push(added);
  db.change({revision:0,action:'draft',page});
  assert.deepEqual(db.read(),initial);
  db.change({revision:1,action:'publish',page});
  assert.deepEqual(publicPage(db.read()).projects.map(p=>p.backgroundColor),page.projects.map(p=>p.backgroundColor));
  page.projects[0].backgroundColor='';
  added.backgroundColor='#fAfAfA';
  page.projects.reverse();
  db.change({revision:2,action:'publish',page});
  assert.equal(publicPage(db.read()).projects.at(-1).backgroundColor,'');
  assert.equal(publicPage(db.read()).projects[0].backgroundColor,'#fAfAfA');
  delete page.projects.at(-1).backgroundColor;
  db.change({revision:3,action:'publish',page});
  assert(!('backgroundColor' in db.read().projects.at(-1)));
});

test('Only an empty string or a six-digit hex color can override the background',()=>{
  const page=structuredClone(initial);
  for(const value of [null,false,42,[],{},'#123','123456','#00112233','#zzzzzz','var(--bad)','url(x)','red;opacity:0']){
    page.projects[0].backgroundColor=value;
    for(const publish of [false,true]) assert.throws(()=>validate(page,publish,()=>true),/background color/);
  }
});

test('priority applies to version 22 only and keeps the source and later admin changes intact',async()=>{
  const {publishedPage}=await import('./project-priority.mjs');
  const page={projects:['Adonia','Introducing dotLaTeX','Shahin Architects Ltd.','Building Care Development Ltd.','SinodTech','Amar Salon ERP','PROBIN NIBASH','Health Chain'].map(name=>({name}))};
  const copy=structuredClone(page);
  assert.deepEqual(publishedPage({id:22,page}).projects.map(p=>p.name),[
    'Introducing dotLaTeX','SinodTech','Amar Salon ERP','Shahin Architects Ltd.',
    'Building Care Development Ltd.','Adonia','PROBIN NIBASH','Health Chain'
  ]);
  assert.deepEqual(page,copy);
  assert.equal(publishedPage({id:23,page}),page);
});

test('project links survive sorting and only open visible projects',async()=>{
  const result=await build({
    entryPoints:[fileURLToPath(new URL('../src/project-links.ts',import.meta.url))],
    bundle:true,platform:'node',format:'esm',write:false,define:{'import.meta.env.PROD':'true'}
  });
  const {projectPath,projectSlug,resolveProject}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const projects=['Introducing dotLaTeX','SinodTech','Amar Salon ERP','Shahin Architects Ltd.','Building Care Development Ltd.','Adonia','PROBIN NIBASH','Health Chain'].map((name,i)=>({
    name,visible:true,illustration:['custom','victory-day','amar-salon','custom','custom','custom','probin-logo','health-chain-logo'][i]
  }));
  const names=['dotlatex','sinodtech','amar-salon','shahin-architects','building-care','adonia','probin-nibash','health-chain'];
  assert.deepEqual(projects.map(projectPath),names.map(n=>'./projects/'+n+'/'));
  const reversed=[...projects].reverse();
  for(const project of projects)assert.equal(resolveProject(reversed,projectSlug(project),''),project);
  projects[0].visible=false;
  assert.equal(resolveProject(projects,'dotlatex',''),undefined);
  assert.equal(resolveProject(projects,'missing','Adonia'),undefined);
  assert.equal(projectPath({...projects[5],name:'One & Two'}),'./?work=One%20%26%20Two');
});

test('shared project HTML includes one safe title, canonical link and gallery cover',async()=>{
  const {projectHTML}=await import('./project-html.mjs');
  const page=structuredClone(initial);
  const project=page.projects.find(p=>p.illustration==='amar-salon');
  project.name='Test </title><script>alert(1)</script>';
  project.description='A "sample" & text';
  const html=projectHTML('<head><title>Old</title><meta name="description" content="Old"></head>','amar-salon',project,page);
  assert.equal(html.includes('Old'),false);
  assert.equal(html.includes('<script>'),false);
  assert.match(html,/A &quot;sample&quot; &amp; text/);
  assert.match(html,/https:\/\/forhad-hassan.vercel.app\/projects\/amar-salon\//);
  assert.match(html,/amar-salon\/m01.webp/);
  page.removed.posts[5]=true;
  assert.doesNotMatch(projectHTML('<head>','amar-salon',project,page),/m01.webp/);
});
