// Build a file-based preview with the same React components as the local editor.
// All edits in this preview live in memory. Never copy the SQLite database here.
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const dir='offline-preview/';
const text=file=>readFileSync(file,'utf8');
const embedded=(file,type)=>'data:'+type+';base64,'+readFileSync(file).toString('base64');
mkdirSync(dir,{recursive:true});
for(const file of ['assets','intro','intro.vtt','intro-cover.jpg','victory-day','amar-salon','Forhad-Hassan-CV.pdf','sinodtech-victory-day.jpg','portfolio-media.js','work-view.js','work-view.css']){
  cpSync('dist/'+file,dir+file,{recursive:true});
}
const photos={};
for (const name of ['intro-cover.jpg','sinodtech-victory-day.jpg',...readdirSync('public/amar-salon').filter(s=>/^[pm]0[1-5]\.webp$/.test(s)).map(s=>'amar-salon/'+s)]) {
  photos['./'+name]=embedded('public/'+name,name.endsWith('.webp')?'image/webp':'image/jpeg');
}
photos['./intro-cover.jpg?v=e0d4bb68']=photos['./intro-cover.jpg'];
function css(prefix) {
  const name=readdirSync('dist/assets').find(n=>n.startsWith(prefix)&&n.endsWith('.css'));
  return text('dist/assets/'+name).replace(/url\(([^)]*\.woff2)\)/g,(_,font)=>
    'url('+embedded(resolve('dist/assets',font),'font/woff2')+')');
}
function localLinks(body) {
  for (const name of ['intro','victory-day','amar-salon']) {
    body=body.replaceAll('"./'+name+'/"','"./'+name+'/index.html"')
      .replaceAll('"./'+name+'/index.html"+','"./'+name+'/"+');
  }
  return body;
}
async function bundle(file) {
  const output=await build({
    entryPoints:[file],bundle:true,write:false,format:'iife',minify:true,jsx:'automatic',
    loader:{'.png':'dataurl','.jpg':'dataurl','.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}
  });
  return localLinks(output.outputFiles[0].text.replace(/<\/script/ig,'<\\/script')
    .replaceAll('../amar-salon/','./amar-salon/').replaceAll('../sinodtech-victory-day.jpg','./sinodtech-victory-day.jpg')
    .replaceAll('../intro-cover.jpg','./intro-cover.jpg')
    .replaceAll('"/Forhad-Hassan-CV.pdf?original=1"', '"./Forhad-Hassan-CV.pdf"')
    .replaceAll('href:"/"','href:"./index.html"')
    .replace(/"\.{1,2}\/forhad-intro\.mp4/g,'"../public/forhad-intro.mp4'));
}
function html(id,title,style,body,extra='') {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+
    title+'</title><style>'+style+'</style></head><body>'+extra+'<div id="'+id+'"></div><script>'+body+'</script></body></html>';
}
const shared=text('src/player.css');
const site=html('root','Portfolio preview',shared+css('styles-')+text('dist/work-view.css'),text('dist/work-view.js')+'\n'+await bundle('src/main.tsx'));
writeFileSync(dir+'index.html',site);
const extra='<textarea hidden style="display:none" id="offline-site">'+site.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</textarea>'+
  '<script type="application/json" id="local-photos">'+JSON.stringify(photos)+'</script>';
writeFileSync(dir+'Editor preview.html',html('editor','Portfolio editor preview',shared+css('index-'),await bundle('src/admin.tsx'),extra));
for (const name of ['intro','victory-day','amar-salon']) {
  const path=dir+name+'/index.html';
  writeFileSync(path,text(path).replaceAll('../forhad-intro.mp4','../../public/forhad-intro.mp4')
    .replaceAll('href="../#','href="../index.html#').replaceAll('href="../"','href="../index.html"'));
}
console.log(resolve(dir+'Editor preview.html'));
