import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Readable } from 'node:stream';
import { api } from './api.mjs';
import { initial, openStore, maxUpload } from './content.mjs';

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
