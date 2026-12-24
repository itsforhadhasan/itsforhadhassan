import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {initial,unpack,check,fileType,maxUpload,maxVideo,mediaPattern,validate,publicPage} from './schema.mjs';
export * from './schema.mjs';
export function openStore(filename) {
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
  db.exec('CREATE TABLE IF NOT EXISTS versions (id INTEGER PRIMARY KEY, stamp TEXT NOT NULL, page TEXT NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS editor (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, draft TEXT, saved TEXT);' +
    'CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, data BLOB NOT NULL);' +
    'INSERT OR IGNORE INTO editor (id,revision) VALUES (1,0)');
  db.prepare('INSERT OR IGNORE INTO versions VALUES (1,?,?)').run(new Date().toISOString(), JSON.stringify(initial));
  const current = () => unpack(db.prepare('SELECT page FROM versions ORDER BY id DESC LIMIT 1').get().page);
  const editor = () => db.prepare('SELECT * FROM editor WHERE id=1').get();
  const state = () => {
    const { draft, revision, saved } = editor();
    return { revision, saved, draft: draft && unpack(draft), published: current(),
      history: db.prepare('SELECT id,stamp FROM versions ORDER BY id DESC').all() };
  };
  return {
    state,
    close: () => db.close(),
    read() {
      return publicPage(current());
    },
    version(id) {
      const row = db.prepare('SELECT page FROM versions WHERE id=?').get(id);
      check(row, 'Version unavailable.', 404);
      return unpack(row.page);
    },
    upload(data, movie = false) {
      check(data.length <= (movie ? maxVideo : maxUpload), movie ? 'Use a video up to 128 MB.' : 'Use a file up to 6 MB.', 413);
      const suffix = movie ? 'mp4' : fileType(data);
      if (movie) check(data.subarray(4,8).toString() === 'ftyp', 'Choose an MP4 file.');
      const id = createHash('sha256').update(data).digest('hex') + '.' + suffix;
      db.prepare('INSERT OR IGNORE INTO media VALUES (?,?)').run(id, data);
      return { id };
    },
    size(id) {
      check(mediaPattern.test(id), 'Invalid file.', 404);
      const row = db.prepare('SELECT length(data) AS bytes FROM media WHERE id=?').get(id);
      check(row, 'File not found.', 404);
      return row.bytes;
    },
    file(id, start = 0, length = maxVideo) {
      check(mediaPattern.test(id), 'Invalid file.', 404);
      const row = db.prepare('SELECT substr(data, ?, ?) AS data FROM media WHERE id=?').get(start + 1, length, id);
      check(row, 'File not found.', 404);
      return Buffer.from(row.data);
    },
    change({ revision, action, page }) {
      check(['draft','publish','discard'].includes(action), 'Choose a valid action.');
      db.exec('BEGIN IMMEDIATE');
      try {
        check(revision === editor().revision, 'A newer edit exists. Reload this tab before saving.', 409);
        const stamp = new Date().toISOString();
        if (action !== 'discard') validate(page, action === 'publish', id => db.prepare('SELECT 1 FROM media WHERE id=?').get(id));
        if (action === 'publish') {
          db.prepare('INSERT INTO versions (stamp,page) VALUES (?,?)').run(stamp, JSON.stringify(page));
          db.exec('DELETE FROM versions WHERE id <> 1 AND id NOT IN (SELECT id FROM versions ORDER BY id DESC LIMIT 10)');
        }
        db.prepare('UPDATE editor SET revision=revision+1,draft=?,saved=? WHERE id=1')
          .run(action === 'draft' ? JSON.stringify(page) : null, action === 'draft' ? stamp : null);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return state();
    },
  };
}
