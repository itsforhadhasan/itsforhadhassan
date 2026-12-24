import type {PortfolioProject} from './portfolio';
import {initial} from './portfolio';
import {parseYouTube,youtubeCover,youtubeId,youtubeLink} from './youtube';
import amar from './covers/amar-salon-facebook.jpg';
import sinod from './covers/sinodtech-facebook.png';
import figma from './covers/probin-logo-preview.png';
import github from './covers/health-chain-logo-preview.png';

// These public page covers are bundled so the original projects also work
// offline and do not depend on temporary image URLs from social networks.
const amarPage='https://www.facebook.com/amarsalonERP';
const sinodPage='https://www.facebook.com/sinodtechbd';
const originals=new Map(initial.projects.map(p=>[p.illustration,p.href]));
const known=new Map([
  [amarPage.toLowerCase(),amar],[sinodPage.toLowerCase(),sinod],
  ['https://amarsalon.com',amar],['https://www.sinodtech.com',sinod],
  [originals.get('probin-logo')!,figma],[originals.get('health-chain-logo')!,github],
]);

export function coverSource(p:PortfolioProject){
  if(p.coverSource)return p.coverSource.trim();
  if(p.href==='./amar-salon/')return amarPage;
  if(p.href===originals.get('victory-day'))return sinodPage;
  if(p.href.startsWith('https://'))return p.href;
  const link=p.links?.find(item=>item.href.startsWith('https://'));
  if(link)return link.href;
  const video=(!p.videoRemoved&&p.video)||p.extraVideos?.[0]||'';
  return youtubeId(video)?youtubeLink(youtubeId(video)):video.startsWith('https://')?video:'';
}

export function savedPreview(source:string){
  const key=parseYouTube(source);
  if(key)return youtubeCover(key);
  const clean=source.replace(/\/$/,'');
  const fb=/^https:\/\/(?:www\.|m\.)?facebook\.com\/([^?/#]+)\/?(?:[?#].*)?$/i.exec(source);
  return known.get(fb?'https://www.facebook.com/'+fb[1].toLowerCase():clean);
}

export function manualCover(p:PortfolioProject){
  return p.coverImage||p.images[p.work?.cover??0]||'';
}

export function projectCover(p:PortfolioProject,file:(id:string)=>string){
  const selected=manualCover(p);
  if(selected)return file(selected);
  const source=coverSource(p);
  if(p.linkCover?.href===source && p.linkCover.id)return file(p.linkCover.id);
  return savedPreview(source)||'';
}

export function reorder<T>(items:T[],from:number,to:number){
  const next=[...items];
  const [selected]=next.splice(from,1);
  next.splice(to,0,selected);
  return next;
}

export function ordinal(place:number){
  const last=place%100;
  const suffix=last>=11&&last<=13?'th':({1:'st',2:'nd',3:'rd'} as Record<number,string>)[place%10]||'th';
  return String(place)+suffix;
}
