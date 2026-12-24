import { BlobNotFoundError, get, head, put } from '@vercel/blob';
import { check } from './schema.mjs';

// Private login data never goes through page versions, exports or the public API.
const path = 'portfolio/account-v1.json';
export async function readAccount() {
  const result = await get(path, { access: 'private', useCache: false });
  if (!result) return null;
  const record = await new Response(result.stream).json();
  check(record?.schema === 1 && Array.isArray(record.sessions), 'Account unavailable.', 503);
  return record;
}

export async function editAccount(change) {
  let etag;
  try {
    etag = (await head(path)).etag;
    check(etag, 'Cannot check account version.', 503);
  } catch (e) {
    if (!(e instanceof BlobNotFoundError)) throw e;
  }
  const current = await readAccount();
  check(Boolean(current) === Boolean(etag), 'Account changed. Try again.', 409);
  const record = current ?? { schema: 1, sessions: [], account: null };
  const result = await change(record);
  try {
    await put(path, JSON.stringify(record), {
      access: 'private', contentType: 'application/json', addRandomSuffix: false,
      ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
    });
  } catch (e) {
    if (/precondition|already exists|etag/i.test(e.name + ' ' + e.message))
      check(false, 'Account changed. Try again.', 409);
    throw e;
  }
  return result;
}
