import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {projectSlug} from './src/project-links';
import {projectHTML} from './server/project-html.mjs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), {
    name:'project-pages',
    apply:'build',
    writeBundle({dir}){
      const shell=readFileSync(dir+'/index.html','utf8');
      const page=JSON.parse(readFileSync('public/published/page.json','utf8'));
      for(const project of page.projects){
        const slug=projectSlug(project);
        if(!slug || !project.visible)continue;
        const path=dir+'/projects/'+slug;
        mkdirSync(path,{recursive:true});
        writeFileSync(path+'/index.html',projectHTML(shell,slug,project,page));
      }
    }
  }],
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.portfolio-data/**', '**/*.sqlite*'] } },
  build: {
    assetsInlineLimit: 32_768,
    rollupOptions: { input: ['index.html', 'admin/index.html', 'intro/index.html', 'victory-day/index.html'] },
  },
});
