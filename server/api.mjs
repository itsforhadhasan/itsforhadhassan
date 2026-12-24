import { check, maxUpload, maxVideo, types } from './content.mjs';
import { sendLinkCover } from './link-cover.mjs';
import { processVideo, rangeFor } from './video.mjs';

async function body(req, max) {
  check(Number(req.headers['content-length'] || 0) <= max, 'File too large.', 413);
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    check(total <= max, 'File too large.', 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Local only. The browser must be on the same loopback origin for all editor operations.
export function api(store, origin) {
  const host = new URL(origin).host;
  return async (req, res, next) => {
    const json = data => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(data));
    };
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Cache-Control', 'no-store');
    try {
      check(req.headers.host === host, 'Use the local editor address.', 403);
      const path = new URL(req.url, origin).pathname;
      if (path === '/Forhad-Hassan-CV.pdf' || path.startsWith('/api/media/')) {
        check(['GET','HEAD'].includes(req.method), 'Read only.', 405);
        let id = path.slice(11);
        if (path === '/Forhad-Hassan-CV.pdf') {
          const page = store.read();
          const original = new URL(req.url, origin).searchParams.has('original');
          check(original || !page.removed.cv, 'This CV is unavailable.', 404);
          id = original ? '' : page.profile.cv;
        }
        if (!id) {
          res.setHeader('Content-Type', 'application/pdf');
          return next();
        }
        const ext = id.split('.').at(-1);
        if (ext === 'mp4') {
          const size = store.size(id);
          const range = rangeFor(req.headers.range,size);
          res.setHeader('Accept-Ranges','bytes');
          if (!range) {
            res.statusCode=416;
            res.setHeader('Content-Range','bytes */'+size);
            return res.end();
          }
          const [start,end] = range;
          if (req.headers.range) {
            res.statusCode=206;
            res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
          }
          res.setHeader('Content-Type',types.mp4);
          res.setHeader('Content-Length',end-start+1);
          return res.end(req.method === 'HEAD' ? undefined : store.file(id,start,end-start+1));
        }
        const data = store.file(id);
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.setHeader('Content-Type', types[ext]);
        res.setHeader('Content-Length', data.length);
        if (ext === 'pdf') res.setHeader('Content-Disposition', 'attachment; filename="Forhad-Hassan-CV.pdf"');
        return res.end(req.method === 'HEAD' ? undefined : data);
      }
      if (!path.startsWith('/api/')) return next();
      if (path === '/api/portfolio' && req.method === 'GET') return json(store.read());
      check(req.method === 'POST', 'Method not allowed.', 405);
      check(req.headers.origin === origin && req.headers['x-portfolio-editor'] === '1' &&
        (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin'), 'Open the editor on this computer.', 403);
      if (path === '/api/upload' || path === '/api/video') {
        check(req.headers['content-type'] === 'application/octet-stream', 'Choose a supported file.', 415);
        if (path === '/api/video') return json(await processVideo(store,await body(req,maxVideo)));
        return json(store.upload(await body(req, maxUpload)));
      }
      check(req.headers['content-type'] === 'application/json', 'Send JSON.', 415);
      const data = JSON.parse((await body(req, 512 * 1024)).toString());
      if (path === '/api/link-cover') return await sendLinkCover(res,data.href);
      if (path === '/api/clip') return json(await processVideo(store,data));
      if (path === '/api/editor') return json(store.state());
      if (path === '/api/version') return json(store.version(data.id));
      if (path === '/api/save') return json(store.change(data));
      check(false, 'Not found.', 404);
    } catch (error) {
      res.statusCode = error.status || (error instanceof SyntaxError ? 400 : 500);
      json({ error: error.status ? error.message : 'Could not process this change.' });
    }
  };
}
