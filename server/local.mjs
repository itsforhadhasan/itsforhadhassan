import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { api } from './api.mjs';
import { openStore } from './content.mjs';

mkdirSync('.portfolio-data', { recursive: true });
const store = openStore('.portfolio-data/portfolio.sqlite');
const origin = 'http://127.0.0.1:4180';
const server = await preview({
  configFile: false,
  appType: 'mpa',
  preview: { port: 4180, host: '127.0.0.1', strictPort: true, cors: false,
    open: process.argv.includes('--open') ? '/admin/' : false },
  plugins: [{ name: 'portfolio-local', configurePreviewServer(server) {
    server.middlewares.use(api(store, origin));
  } }],
});
server.httpServer.on('close', () => store.close());
console.log('Local editor  ' + origin + '/admin/');
console.log('Local site    ' + origin + '/');
console.log('The live website is unchanged. Press Ctrl+C to stop.');
