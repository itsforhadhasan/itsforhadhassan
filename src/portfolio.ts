import content from './content.json';

export type Folder='images'|'videos'|'audio';
export type WorkRef={
  kind:'post'|'image'|'video'|'link';
  index:number;
  folder:Folder;
  category:string;
};
export type WorkLibrary={
  images:string[]|null;
  videos:string[]|null;
  audio?:string[]|null;
  entries:WorkRef[];
  cover:number;
};
export type PortfolioProject = Omit<(typeof content.projects)[number], 'images'|'removedImages'> & {
  work?:WorkLibrary;
  coverImage?:string;
  coverSource?:string;
  linkCover?:{href:string;id:string};
  links?:{label:string;href:string}[];
  images: string[];
  memeImages?: string[];
  extraVideos?: string[];
  removedImages: {id: string; index: number}[];
};
export type Portfolio = Omit<typeof content, 'projects'> & { projects: PortfolioProject[] };
export const initial: Portfolio = content;
export const offline = typeof location !== 'undefined' && (location.protocol === 'file:' ||
  (location.href === 'about:srcdoc' && document.baseURI.startsWith('file:')));
export let snapshot = false;
let overflow=new Set<string>();
export const useSnapshot=(value:boolean,ids:string[])=>{snapshot=value;overflow=new Set(ids)};
export const media = (id: string) => offline && id.startsWith('blob:') ? id : snapshot ? overflow.has(id)||id.endsWith('.mp4') ? 'https://forhad-hassan.vercel.app/api/media/'+id : 'https://raw.githubusercontent.com/itsforhadhasan/itsforhadhassan/main/archive/media/'+id : './api/media/' + id;
export const formatTime = (n: number) => {
  if (!Number.isFinite(n) || n < 0) return '–:––';
  const seconds = Math.round(n);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};
export const salonKeys = ['p01','p02','p03','p04','p05','m01','m02','m03','m04','m05'];
export const salonPreview = (removed:boolean[]) =>
  [0,1,9,2,3,4,5,6,7,8].filter(index=>!removed[index]).slice(0,3);
export const lines = (text: string) => text.split('\n').map(line => line.trim()).filter(Boolean);
