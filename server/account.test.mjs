import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { accountService } from './account.mjs';

const secret = () => randomBytes(32).toString('base64url');
function fixture() {
  const key = secret();
  const setup = { key, username: 'Designer', password: secret() };
  let saved = null;
  const read = async () => structuredClone(saved);
  const edit = async mutate => {
    const record = await read() ?? { schema: 1, sessions: [], account: null };
    const result = await mutate(record);
    saved = record;
    return result;
  };
  const auth = accountService({ read, edit, keyHash: createHash('sha256').update(key).digest('hex') });
  const browser = () => {
    const req = { headers: {} };
    let cookie = '';
    const res = { setHeader(name, value) {
      assert.equal(name, 'Set-Cookie');
      cookie = value;
      req.headers.cookie = value.split(';')[0];
    } };
    return { send: (action, data = {}) => auth.handle(action, req, res, data),
      signedIn: () => auth.signedIn(req), cookie: () => cookie };
  };
  return { setup, read, browser, auth };
}

test('server expiry matches cookie lifetime for temporary, normal and remembered logins', async () => {
  const {setup, browser, read}=fixture();
  const client=browser();
  for(const [route,data,seconds] of [
    ['login',{key:setup.key},1800],
    ['setup',setup,28800],
    ['login',{username:setup.username,password:setup.password,remember:true},2592000],
  ]){
    const before=Date.now();
    await client.send(route,data);
    const expires=(await read()).sessions.at(-1).expires;
    assert.ok(expires>=before+seconds*1000 && expires<=Date.now()+seconds*1000);
    assert.ok(client.cookie().endsWith('Max-Age='+seconds));
  }
});

test('one owner, private account, no clear text credentials, no key login after setup', async () => {
  const {setup, browser, read} = fixture();
  const first = browser(), other = browser();
  await assert.rejects(first.send('setup', {...setup,key:secret()}), {status:401});
  await assert.rejects(first.send('setup', {...setup,password:'short'}), {status:400});
  await first.send('login',{key:setup.key});
  assert.match(first.cookie(), /Max-Age=1800/);
  await other.send('setup',setup);
  assert.equal(await first.signedIn(), false);
  assert.equal(await other.signedIn(), true);
  assert.deepEqual(await first.send('access'), {configured:true,signedIn:false,username:''});
  assert.equal((await other.send('access')).username,setup.username);
  await assert.rejects(first.send('setup',setup), {status:409});
  await assert.rejects(first.send('login',{key:setup.key}), {status:401});
  const raw = JSON.stringify(await read());
  for(const value of [setup.password,setup.key,other.cookie().split(';')[0].split('=')[1]])
    assert.equal(raw.includes(value),false);
});

test('remember me, password change and logout revoke previous sessions', async () => {
  const {setup,browser,auth} = fixture();
  const a = browser(), b = browser();
  await a.send('setup',setup);
  assert.match(a.cookie(), /Max-Age=28800/);
  await b.send('login',{username:'designer',password:setup.password,remember:true});
  assert.match(b.cookie(), /Secure; HttpOnly; SameSite=Strict; Max-Age=2592000/);
  const password = secret();
  await assert.rejects(b.send('change-password',{currentPassword:secret(),password}), {status:401});
  await b.send('change-password',{currentPassword:setup.password,password});
  assert.equal(await a.signedIn(),false);
  assert.equal(await b.signedIn(),true);
  await assert.rejects(a.send('login',{username:setup.username,password:setup.password}),{status:401});
  await a.send('login',{username:setup.username,password});
  const cookie = a.cookie().split(';')[0];
  await a.send('logout');
  assert.equal(await auth.signedIn({headers:{cookie}}), false);
  assert.equal(await b.signedIn(), true);
});

test('failed attempts are limited and only the recovery key can reset a forgotten password', async () => {
  const {setup,browser} = fixture();
  const a = browser(), b = browser();
  await a.send('setup',setup);
  for(let i=0;i<5;i++) await assert.rejects(b.send('login',{username:'wrong',password:secret()}),{status:401});
  await assert.rejects(b.send('login',{username:setup.username,password:setup.password}),{status:429});
  const password = secret();
  await assert.rejects(b.send('reset-password',{password,key:secret()}),{status:401});
  await assert.rejects(b.send('change-password',{currentPassword:setup.password,password}),{status:401});
  await b.send('reset-password',{key:setup.key,password});
  assert.equal(await a.signedIn(),false);
  assert.equal((await b.send('access')).username,setup.username);
  await a.send('login',{username:setup.username,password});
  assert.equal(await a.signedIn(),true);
});
