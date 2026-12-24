import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { check } from './schema.mjs';
import { readAccount, editAccount } from './account-store.mjs';
import verifier from './verifier.mjs';

const derive = promisify(scrypt);
const options = { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 };
const digest = value => createHash('sha256').update(value).digest('hex');
const equal = (a, b) => timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
const cookie = '__Host-portfolio=';
const day = 86400;
const windowMs = 10 * 60 * 1000;

function requireKey(key, hash) {
  check(typeof key === 'string' && /^[\w-]{43}$/.test(key) && equal(digest(key), hash),
    'Choose the original Portfolio-Admin-Key.txt file.', 401);
}

async function newPassword(password) {
  check(typeof password === 'string' && [...password].length >= 15 && password.length <= 256 &&
    password.trim().length > 0, 'Use a password with 15 to 256 characters.');
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 32, options);
  return { salt, hash: hash.toString('hex') };
}

async function verify(record, username, password) {
  const now = Date.now();
  if (!record.attempts || now >= record.attempts.until)
    record.attempts = { until: now + windowMs, failures: 0 };
  check(record.attempts.failures < 5, 'Too many attempts. Wait 10 minutes or use your recovery file.', 429);
  const { account } = record;
  const input = typeof password === 'string' && password.length <= 256 ? password : '';
  const derived = await derive(input, account.salt, 32, options);
  const ok = equal(derived.toString('hex'), account.hash) &&
    typeof username === 'string' && username.trim().toLowerCase() === account.username.toLowerCase();
  if (!ok) {
    record.attempts.failures++;
    return false;
  }
  record.attempts = null;
  return true;
}

function sessionId(req) {
  const value = (req.headers.cookie || '').split(/; */).find(c => c.startsWith(cookie))?.slice(cookie.length);
  return value && /^[\w-]{43}$/.test(value) ? digest(value) : null;
}
function active(record, id) {
  return id && record?.sessions.find(s => s.id === id && s.expires > Date.now());
}
function sessionCookie(value, seconds) {
  return cookie + value + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + seconds;
}
function issue(record, remember) {
  const seconds = !record.account ? 30 * 60 : remember ? 30 * day : 8 * 3600;
  const value = randomBytes(32).toString('base64url');
  record.sessions = record.sessions.filter(s => s.expires > Date.now()).slice(-7);
  record.sessions.push({ id: digest(value), expires: Date.now() + seconds * 1000, remember });
  return sessionCookie(value, seconds);
}

export const accountRoutes = new Set(['access','login','setup','change-password','reset-password','logout']);

export function accountService({ read = readAccount, edit = editAccount, keyHash = verifier } = {}) {
  async function signedIn(req) {
    const id = sessionId(req);
    return Boolean(id && active(await read(), id));
  }
  async function handle(route, req, res, data) {
    const id = sessionId(req);
    if (route === 'access') {
      const record = await read();
      const signedIn = Boolean(active(record, id));
      return { configured: Boolean(record?.account), signedIn,
        username: signedIn ? record.account?.username ?? '' : '' };
    }
    if (route === 'logout') {
      if (id && active(await read(), id)) {
        await edit(record => { record.sessions = record.sessions.filter(s => s.id !== id); });
      }
      res.setHeader('Set-Cookie', sessionCookie('', 0));
      return { ok: true };
    }
    check(data && typeof data === 'object' && !Buffer.isBuffer(data), 'Invalid form.');
    if (route === 'reset-password' || route === 'setup' || (route === 'login' && data.key !== undefined))
      requireKey(data.key, keyHash);
    // A failed password attempt must be saved before returning the error.
    const result = await edit(async record => {
      const { account } = record;
      if (route === 'login') {
        if (!account) requireKey(data.key, keyHash);
        else {
          check(data.key === undefined, 'Use your password or choose Forgot password.', 401);
          if (!await verify(record, data.username, data.password)) return null;
        }
        return issue(record, data.remember === true);
      }
      let username = account?.username;
      let remember = data.remember === true;
      if (route === 'setup') {
        check(!account, 'Your login is already set up. Sign in instead.', 409);
        username = typeof data.username === 'string' ? data.username.trim() : '';
        check(/^[A-Za-z0-9._-]{3,40}$/.test(username), 'Use 3–40 letters, numbers, dots, hyphens or underscores.');
      } else if (route === 'change-password') {
        const session = active(record, id);
        check(account && session, 'Sign in again to change your password.', 401);
        if (!await verify(record, username, data.currentPassword)) return null;
        check(data.currentPassword !== data.password, 'Choose a different new password.');
        remember = session.remember;
      } else {
        check(route === 'reset-password' && account, 'Set up your login first.', 409);
      }
      const credentials = await newPassword(data.password);
      record.account = { username, ...credentials };
      record.sessions = [];
      record.attempts = null;
      return issue(record, remember);
    });
    check(result, route === 'change-password' ? 'Incorrect current password.' : 'Incorrect username or password.', 401);
    res.setHeader('Set-Cookie', result);
    return { ok: true };
  }
  return { signedIn, handle };
}
