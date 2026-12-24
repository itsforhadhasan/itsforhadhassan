import {initial, type PortfolioProject, type Folder, type WorkRef} from './portfolio';
import {library, videos, isAudioURL} from './work-library';
import {parseYouTube, youtubeId} from './youtube';
import {savedPreview} from './project-covers';

type WorkType=Folder|'links';
type Item=Omit<WorkRef,'folder'> & {folder:WorkType; preview?:string; youtube?:string; title?:string};
const descriptions:Record<string,string>={
  'victory-day':'I made a Victory Day reel for SinodTech. Green lines trace the National Martyrs’ Memorial against the red circle of the Bangladesh flag.',
  'amar-salon':'I designed product posts and memes for Amar Salon to show how salon owners can track payments and manage bookings.',
  'probin-logo':'I designed over 30 mobile screens for care home staff to manage resident records, appointments and donations.',
  'health-chain-logo':'I built a healthcare portal where patients can book appointments. Doctors, hospitals and administrators each have their own dashboard.',
};

export function shortDescription(p:PortfolioProject){
  const original=initial.projects.find(v=>v.illustration===p.illustration);
  if(original && p.description===original.description && p.name===original.name && descriptions[p.illustration])
    return descriptions[p.illustration];
  const text=p.description.trim().replace(/\s+/g,' ');
  if(!text)return [p.category,...p.technologies.slice(0,3)].filter(Boolean).join(' · ').slice(0,210);
  if(text.length<=210)return text;
  const part=text.slice(0,208);
  const complete=part.match(/^.*[.!?।](?=\s)/)?.[0];
  return complete || part.replace(/\s+\S*$/,'')+'…';
}

function key(href:string){
  try{
    const u=new URL(href);
    const yt=parseYouTube(href);
    if(yt)return 'yt:'+yt;
    return u.href.replace(/\/$/,'');
  }catch{return href}
}

function group(ref:WorkRef,href:string):Item{
  const item=(folder:WorkType,category:string):Item=>({...ref,folder,category:ref.category||category});
  if(ref.kind==='post'||ref.kind==='image')return item('images','Project images');
  if(ref.folder==='audio'||isAudioURL(href))return item('audio','Audio tracks');
  const youtube=youtubeId(href)||parseYouTube(href);
  if(youtube)return {...item('videos','YouTube'),youtube};
  if(/^https:\/\/(?:[\w-]+\.)?(facebook|instagram)\.com\/(?:share\/r|reels?)\//i.test(href)){
    return item('videos',/facebook\.com\//i.test(href)?'Facebook Reels':'Instagram Reels');
  }
  if(ref.kind==='video'||ref.folder==='videos'||/\.(mp4|webm)(?:[?#]|$)/i.test(href))
    return item('videos','Project videos');
  if(ref.category && ref.folder==='images')return item('images',ref.category);
  if(/^https:\/\/(www\.)?figma\.com\//i.test(href))return item('links','Figma');
  if(/^https:\/\/(www\.)?github\.com\//i.test(href))return item('links','GitHub');
  return item('links','Project links');
}

// Build the visitor's gallery without changing saved editor references or indices.
export function workForDisplay(p:PortfolioProject,removed:boolean[],file:(id:string)=>string){
  const work=library(p,removed);
  const movies=videos(p);
  const links=[...(p.links||[])];
  const refs=[...work.entries];
  const existing=new Set([...links.map(l=>key(l.href)),...movies.map(key)]);
  function addLink(href:string,label:string){
    if(!/^https:\/\//i.test(href)||existing.has(key(href)))return;
    try{
      const url=new URL(href);
      if(url.username||url.password)return;
      href=url.href;
    }catch{return}
    existing.add(key(href));
    const index=links.push({href,label})-1;
    refs.push({kind:'link',folder:'images',category:'',index});
  }
  if(p.href==='./amar-salon/' && p.illustration==='amar-salon'){
    // Carry over the two public destinations from the existing case study.
    addLink('https://amarsalon.com/','Amar Salon website');
    addLink('https://www.facebook.com/amarsalonERP','Amar Salon on Facebook');
  }else{
    const label=p.linkText.trim();
    addLink(p.href,!label||/^(view work|project details|view all 10 posts)$/i.test(label)?'Open project':label);
  }
  const originalReel=initial.projects.find(project=>project.illustration==='victory-day')?.href;
  const entries=refs.map(ref=>{
    const href=ref.kind==='link'?links[ref.index].href:ref.kind==='video'?movies[ref.index]:'';
    const item=group(ref,href);
    if(href && !item.youtube){
      if(href===originalReel)item.preview='./sinodtech-victory-day.jpg';
      else if(item.folder==='links')item.preview=p.linkCover?.href===href&&p.linkCover.id?file(p.linkCover.id):savedPreview(href);
    }
    if(ref.kind==='video' && item.category==='Facebook Reels')item.title='Facebook reel '+(ref.index+1);
    return item;
  });
  return {...p,links,work:{...work,entries}};
}
