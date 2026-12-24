import {salonKeys, type PortfolioProject, type WorkLibrary, type WorkRef, type Folder} from './portfolio';

// The gallery points to the same files and links as the project, including old posts.
// Reading an older version does not change its saved data.
export function library(p:PortfolioProject,hidden:boolean[]):WorkLibrary {
  if(p.work) return p.work;
  const salon=p.illustration==='amar-salon';
  const entries:WorkRef[]=[];
  const types=['Product posts','Memes'];
  if(salon) salonKeys.forEach((_,index)=>{
    if(!hidden[index]) entries.push({kind:'post',index,folder:'images',category:types[Number(index>=5)]});
  });
  p.images.forEach((id,index)=>entries.push({kind:'image',index,folder:'images',
    category:salon?types[Number(!!p.memeImages?.includes(id))]:''}));
  videos(p).forEach((_,index)=>entries.push({kind:'video',index,folder:'videos',category:''}));
  p.links?.forEach((_,index)=>entries.push({kind:'link',index,folder:'images',category:''}));
  return {entries,images:salon?types:[],videos:[],cover:p.images.length?0:-1};
}

export function videos(p:PortfolioProject) {
  return [p.videoRemoved?'':p.video,...(p.extraVideos||[])].filter(Boolean);
}
export const folderTitle=(folder:Folder)=>folder==='images'?'Images':'Videos';
export const matches=(ref:WorkRef,folder:Folder|'all',category:string)=>
  folder==='all'||(ref.folder===folder && (!category || ref.category===category));

export function removeRef(work:WorkLibrary,item:WorkRef):WorkLibrary {
  const entries=work.entries.filter(ref=>ref!==item).map(ref=>
    ref.kind===item.kind && ref.kind!=='post' && ref.index>item.index ? {...ref,index:ref.index-1}:ref);
  let cover=work.cover;
  if(item.kind==='image' && cover>=item.index) cover=cover===item.index?-1:cover-1;
  return {...work,entries,cover};
}

export function restoreRef(work:WorkLibrary,kind:'post'|'image',index:number,category=''):WorkLibrary {
  const entries=work.entries.map(ref=>kind==='image'&&ref.kind===kind&&ref.index>=index?
    {...ref,index:ref.index+1}:ref);
  const images=work.images||[];
  entries.push({kind,index,category:images.includes(category)?category:'',folder:'images'});
  return {...work,entries,images,cover:kind==='image'&&work.cover>=index?work.cover+1:work.cover};
}

export function normalizedVideos(p:PortfolioProject):Partial<PortfolioProject> {
  return p.videoRemoved && p.extraVideos?.length
    ? {video:p.extraVideos[0],videoRemoved:false,extraVideos:p.extraVideos.slice(1)} : {};
}

export function shortAddress(href:string) {
  try {
    const url=new URL(href);
    return url.hostname.replace(/^www\./,'')+(url.pathname==='/'&&!url.search?'':'/…');
  }catch{return 'Link'}
}
