import {salonKeys, type Portfolio, type PortfolioProject, type WorkLibrary, type WorkRef, type Folder} from './portfolio';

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
export const folderTitle=(folder:Folder)=>({images:'Images',videos:'Videos',audio:'Audio'})[folder];
export const isAudioURL=(href:string)=>/^https:\/\/[^?#]+\.(?:mp3|wav|ogg|m4a|aac|flac|opus)(?:[?#]|$)/i.test(href);
export const matches=(ref:WorkRef,folder:Folder|'all',category:string)=>
  folder==='all'||(ref.folder===folder && (!category || ref.category===category));

// Remove by reference, not by file ID. A client can reuse the same file in other categories.
export function removeWork(p:PortfolioProject,work:WorkLibrary,removed:Portfolio['removed'],
  target:WorkRef | Pick<WorkRef,'folder'|'category'>) {
  const next={...work};
  const single='kind' in target;
  if(!single){
    const names=work[target.folder];
    if(!target.category || !names?.includes(target.category)) throw Error('Choose a category to remove.');
    next[target.folder]=names.filter(name=>name!==target.category);
  }
  const drop={image:new Set<number>(),video:new Set<number>(),link:new Set<number>(),post:new Set<number>()};
  for(const item of work.entries){
    const selected=single ? item.kind===target.kind && item.index===target.index :
      item.folder===target.folder && item.category===target.category;
    if(selected)drop[item.kind].add(item.index);
  }

  // Compact each backing array once. Post slots keep their original index for Restore.
  function compact<T>(items:T[],excluded:Set<number>){
    const kept:T[]=[];
    const positions=items.map((item,i)=>excluded.has(i)?-1:kept.push(item)-1);
    return {kept,positions};
  }
  const image=compact(p.images,drop.image);
  const link=compact(p.links||[],drop.link);
  const movies=videos(p);
  const video=compact(movies,drop.video);
  const positions={image,link,video};
  next.cover=image.positions[work.cover]??-1;
  next.entries=work.entries.filter(item=>!drop[item.kind].has(item.index)).map(item=>
    item.kind==='post'?item:{...item,index:positions[item.kind].positions[item.index]});

  const project:Partial<PortfolioProject>={work:next,...normalizedVideos(p)};
  if(drop.image.size){
    project.images=image.kept;
    const removedPhotos=p.images.flatMap((id,index)=>drop.image.has(index)?[{id,index}]:[]);
    project.removedImages=[...removedPhotos,...p.removedImages].slice(0,10);
    // Category references replace the legacy meme ID list.
    project.memeImages=[];
  }
  if(drop.link.size) project.links=link.kept;
  if(drop.video.size){
    project.video=video.kept[0]||movies[0];
    project.videoRemoved=video.kept.length===0;
    project.extraVideos=video.kept.slice(1);
  }
  const posts=removed.posts.map((hidden,i)=>hidden||drop.post.has(i));
  return {project,removed:{...removed,posts}};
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
