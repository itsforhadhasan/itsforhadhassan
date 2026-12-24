import {lookup} from 'node:dns/promises';
import {get} from 'node:https';
import {isIPv4} from 'node:net';
import {fileType,types} from './schema.mjs';

const maxBytes=3*1024*1024;
const allowedTypes=new Set(['image/jpeg','image/png','image/webp']);
const redirects=new Set([301,302,303,307,308]);

// Only the signed-in editor may ask for a preview. Pin the checked address for
// every request, including redirects and the image URL supplied by the page.
export function publicAddress(address) {
  if(!isIPv4(address))return false;
  const [a,b,c]=address.split('.').map(Number);
  return !(a===0||a===10||a===127||a>=224||
    (a===100&&b>=64&&b<=127)||(a===169&&b===254)||
    (a===172&&b>=16&&b<=31)||(a===192&&(b===168||(b===0&&(c===0||c===2))||(b===88&&c===99)))||
    (a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113));
}
function httpsURL(value,base) {
  const url=new URL(value,base);
  if(url.protocol!=='https:'||url.username||url.password||url.port||url.href.length>4096||
    !url.hostname.includes('.')||url.hostname.endsWith('.')||url.hostname.endsWith('.local')||
    url.hostname.endsWith('.localhost')||url.hostname.includes(':'))throw Error('Use a public HTTPS link.');
  return url;
}

function decode(value){
  return value.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi,entity=>{
    const key=entity.slice(1,-1).toLowerCase();
    if(key[0]!=='#')return {amp:'&',quot:'"',apos:"'",lt:'<',gt:'>'}[key];
    const n=key[1]==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
    return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';
  });
}

export function previewURLs(html,base) {
  const found=new Map();
  const priority=['cover','og:image:secure_url','og:image','og:image:url','twitter:image','twitter:image:src','image_src'];
  for(const [tag] of html.matchAll(/<(?:meta|link|img)\b[^>]{1,8192}>/gi)){
    const attrs=Object.create(null);
    for(const [,key,dq,sq,plain] of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))/g)){
      attrs[key.toLowerCase()]=decode(dq??sq??plain);
    }
    const cover=/^<img\b/i.test(tag)&&/\bcover (photo|image)\b/i.test(attrs.alt||'');
    const type=cover?'cover':(attrs.property||attrs.name||attrs.rel||'').toLowerCase();
    const source=cover?attrs.src:attrs.content||attrs.href;
    if(!source||!priority.includes(type)||found.has(type))continue;
    try {found.set(type,httpsURL(source,base).href)}catch{ /* Ignore unusable metadata. */ }
  }
  return [...new Set(priority.map(key=>found.get(key)).filter(Boolean))];
}

async function read(url,signal){
  const {address}=await lookup(url.hostname,{family:4});
  if(!publicAddress(address))throw Error('Not public.');
  signal.throwIfAborted();
  const response=await new Promise((resolve,reject)=>{
    get(url,{signal,agent:false,family:4,lookup:(_host,_opts,cb)=>cb(null,address,4),
      headers:{'User-Agent':'PortfolioLinkPreview/1.0',Accept:'*/*','Accept-Encoding':'identity'}},
      resolve).on('error',reject);
  });
  try{
    const type=response.headers['content-type']?.split(';')[0].trim().toLowerCase();
    if(redirects.has(response.statusCode)&&response.headers.location)return {redirect:response.headers.location};
    if(response.statusCode!==200)throw Error('Preview unavailable.');
    const html=type==='text/html'||type==='application/xhtml+xml';
    if(!html&&!allowedTypes.has(type))throw Error('No preview.');
    const limit=html?768*1024:maxBytes;
    const chunks=[];
    let size=0;
    for await(const chunk of response){
      size+=chunk.length;
      if(size>limit&&!html)throw Error('Image too large.');
      chunks.push(chunk);
      if(size>=limit)break;
    }
    const data=Buffer.concat(chunks);
    if(html)return {html:data.toString('utf8')};
    if(!data.length||types[fileType(data)]!==type)throw Error('Invalid image.');
    return {data,type};
  }finally{response.destroy()}
}

export async function linkCover(href,readURL=read){
  if(typeof href!=='string'||href.length>2000)return null;
  const signal=AbortSignal.timeout(8500);
  async function load(value){
    let url=httpsURL(value);
    for(let step=0;step<=3;step++){
      const result=await readURL(url,signal);
      if(!result.redirect)return {...result,url};
      url=httpsURL(result.redirect,url);
    }
    throw Error('Too many redirects.');
  }
  try{
    const result=await load(href);
    if(result.data)return result;
    for(const candidate of previewURLs(result.html,result.url).slice(0,3)){
      if(signal.aborted)break;
      try{const image=await load(candidate);if(image.data)return image}catch{ /* Try the next preview. */ }
    }
  }catch{ /* A preview failure must never stop a project from being published. */ }
  return null;
}

export async function sendLinkCover(res,href){
  const image=await linkCover(href);
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
  res.setHeader('X-Content-Type-Options','nosniff');
  if(!image){res.statusCode=204;return res.end()}
  res.setHeader('Content-Type',image.type);
  res.setHeader('Content-Length',image.data.length);
  res.end(image.data);
}
