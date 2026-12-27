import { readFileSync } from 'node:fs';

export const initial = JSON.parse(readFileSync(new URL('../src/content.json', import.meta.url), 'utf8'));
export const maxUpload = 6 * 1024 * 1024;
// Decimal GB. Only unique archived photos and PDFs count.
export const backupLimit = 1_000_000_000;
export function fitsArchive(used, size) {
  return Number.isSafeInteger(size) && size > 0 && used + size <= backupLimit;
}
export function backupUsage(bytes) {
  if (bytes > backupLimit) return 'over';
  return bytes >= backupLimit * 0.8 ? 'warning' : 'ok';
}
export const maxVideo = 128 * 1024 * 1024;
export const mediaPattern = /^[a-f0-9]{64}\.(?:jpg|png|webp|pdf|mp4)$/;
export const types = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf', mp4:'video/mp4' };

// Older databases have no film settings. Read them without changing saved rows.
export function unpack(json) {
  const page = JSON.parse(json);
  page.film ??= { ...initial.film };
  page.salon ??= [...initial.salon];
  page.removed ??= structuredClone(initial.removed);
  for (const project of page.projects) {
    project.video ??= '';
    project.coverRemoved ??= false;
    project.videoRemoved ??= false;
    project.removedImages ??= [];
  }
  return page;
}

export function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}

export function fileType(data) {
  const text = data.subarray(0, 16).toString('latin1');
  if (text.startsWith('%PDF-') && data.subarray(-1024).includes('%%EOF')) return 'pdf';
  if (text.startsWith('\x89PNG\r\n\x1a\n') && text.endsWith('IHDR')) return 'png';
  if (text.startsWith('\xff\xd8\xff') && data.subarray(-2).toString('hex') === 'ffd9') return 'jpg';
  if (text.startsWith('RIFF') && text.slice(8, 15) === 'WEBPVP8') return 'webp';
  check(false, 'Choose a JPG, PNG, WebP or PDF file.');
}

// Only accept known fields. A draft may have unfinished fields, but never unsafe links.
export function validate(page, publish, lookup) {
  const obj = (value, shape) => {
    check(value && typeof value === 'object' && !Array.isArray(value) &&
      Object.keys(value).length === Object.keys(shape).length &&
      Object.keys(shape).every(k => Object.hasOwn(value, k)), 'This page has an unexpected format.');
  };
  const list = (value, length) => check(Array.isArray(value) && value.length <= length, 'Too many items in this list.');
  const text = (value, name, max = 180, required = true) => {
    check(typeof value === 'string' && value.length <= max && !value.includes('\0'), 'Check the length of ' + name + '.');
    if (required && publish) check(value.trim(), 'Please fill in ' + name + '.');
  };
  const address = (s, contact = false) => {
    if (!s) return;
    if (contact && /^tel:\+?[\d ()-]{5,25}$/.test(s)) return;
    if (!contact && ['./amar-salon/', './victory-day/', './intro/'].includes(s)) return;
    check(/^https:\/\/[^\s\\]+$/i.test(s) && URL.canParse(s) && !new URL(s).username && !new URL(s).password,
      'Use a full https:// link' + (contact ? ' or a tel: number.' : '.'));
  };
  const media = (id, pdf = false) => {
    if (id === '') return;
    check(typeof id === 'string' && mediaPattern.test(id) && !id.endsWith('.mp4') && id.endsWith('.pdf') === pdf && lookup(id),
      'A file is missing or has the wrong format. Upload it again.');
  };
  // Absent settings use the original content without rewriting old drafts or history.
  const shape={...initial};
  for(const key of ['hireNotes','paidMedia','slides','workAreas','labels']){
    if(page && Object.hasOwn(page,key))shape[key]=null;
  }
  obj(page,shape);
  if (Object.hasOwn(page,'hireNotes')) {
    list(page.hireNotes,16);
    check(page.hireNotes.length, 'Keep at least one Why hire me card.');
    page.hireNotes.forEach((card,i)=>{
      check(Array.isArray(card) && card.length === 3, 'Check card '+(i+1)+'.');
      text(card[0], 'card '+(i+1)+' topic', 48);
      text(card[1], 'card '+(i+1)+' title', 72);
      text(card[2], 'card '+(i+1)+' description', 240);
    });
  }
  if(Object.hasOwn(page,'workAreas'))text(page.workAreas,'areas of work',600);
  if(Object.hasOwn(page,'slides')){
    list(page.slides,5);
    page.slides.forEach((slide,i)=>text(slide,'extra slide '+(i+1),60));
  }
  if(Object.hasOwn(page,'labels')){
    const labels=page.labels;
    check(labels&&typeof labels==='object'&&!Array.isArray(labels),'Check the section titles.');
    for(const [key,value] of Object.entries(labels)){
      check(['experience','work','creative','knowledge','about','featured','education','approach','contact'].includes(key),'Unknown section title.');
      text(value,key+' section title',72);
    }
  }
  if(Object.hasOwn(page,'paidMedia')){
    obj(page.paidMedia,{title:0,workflows:0});
    const {title,workflows}=page.paidMedia;
    text(title,'paid media section title',72);
    list(workflows,8);
    check(workflows.length,'Keep at least one ad workflow.');
    const platforms=new Set();
    for(const [i,workflow] of workflows.entries()){
      obj(workflow,{platform:0,heading:0,intro:0,steps:0});
      const {platform,heading,intro,steps}=workflow;
      text(platform,'workflow '+(i+1)+' platform name',36);
      const key=platform.trim().toLowerCase();
      if(publish)check(!platforms.has(key),'Use a different platform name for each workflow.');
      platforms.add(key);
      text(heading,platform+' workflow heading',80,false);
      text(intro,platform+' introduction',400);
      list(steps,20);
      check(steps.length,'Keep at least one step in '+platform+'.');
      for(const [n,step] of steps.entries()){
        obj(step,{category:0,title:0,description:0,cta:0,href:0});
        const label=platform+' step '+(n+1);
        text(step.category,label+' category',40);
        if(publish)check(step.category.trim().toLowerCase()!=='all','Choose a category other than All for '+label+'.');
        text(step.title,label+' title',80);
        text(step.description,label+' description',500);
        text(step.cta,label+' button text',56,false);
        text(step.href,label+' button link',1500,!!step.cta.trim());
        const link=step.href.trim();
        if(link&&!/^#[a-z][a-z0-9-]*$/i.test(link)){
          check(/^https:\/\//i.test(link),'Use a section such as #contact or an https:// link for '+label+'.');
          address(link);
        }
      }
    }
  }
  obj(page.removed, initial.removed);
  const bool = value => typeof value === 'boolean';
  check(['photo','video','poster','cv'].every(key=>bool(page.removed[key])) &&
    Array.isArray(page.removed.posts) && page.removed.posts.length === 10 && page.removed.posts.every(bool),
    'Check the media visibility settings.');
  const video = id => {
    if(typeof id==='string' && id.startsWith('https://')){
      text(id,'video link',2000);
      address(id);
      return;
    }
    check(id === '' || (typeof id === 'string' && (/^yt:[A-Za-z0-9_-]{11}$/.test(id) || (mediaPattern.test(id) && id.endsWith('.mp4') && lookup(id)))), 'Choose a valid video link.');
  };
  obj(page.film, initial.film);
  video(page.film.video);
  media(page.film.poster);
  text(page.film.credit, 'video credit', 180, false);
  check(Array.isArray(page.salon) && page.salon.length === 10, 'Check the Amar Salon collection.');
  for (const id of page.salon) media(id);
  for (const part of ['profile', 'job', 'about']) {
    const values = page[part];
    obj(values, initial[part]);
    for (const [key, value] of Object.entries(values)) {
      if (key === 'photo' || key === 'cv') media(value, key === 'cv');
      else text(value, part + ' / ' + key, ['intro','bio','responsibilities','availability','roles'].includes(key) ? 3000 : 180, key !== 'url');
      if (key === 'url') address(value);
    }
  }
  text(page.email, 'email', 254);
  if (publish) check(/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(page.email), 'Enter a valid email.');
  list(page.projects, 50);
  for (const p of page.projects) {
    const {links=[],extraVideos=[],memeImages=[],work,coverImage='',coverSource='',linkCover,backgroundColor,...base}=p;
    if(backgroundColor!==undefined) {
      check(typeof backgroundColor==='string' && (backgroundColor==='' || /^#[0-9a-f]{6}$/i.test(backgroundColor)),
        'Choose a project background color or remove it.');
    }
    media(coverImage);
    text(coverSource,'cover source',1500,false);
    check(!coverSource||coverSource.startsWith('https://'),'Use an https:// cover link.');
    address(coverSource);
    if(linkCover!==undefined){
      obj(linkCover,{href:'',id:''});
      text(linkCover.href,'preview link',2000);
      check(linkCover.href.startsWith('https://'),'Use an https:// preview link.');
      address(linkCover.href);
      media(linkCover.id);
    }
    const capacity=work===undefined?10:500;
    obj(base, initial.projects[0]);
    list(links,capacity);
    for(const link of links){
      obj(link,{label:'',href:''});
      text(link.label,'work link label',80);
      text(link.href,'work URL',1500);
      check(!link.href || link.href.startsWith('https://'),'Use an https:// work link.');
      address(link.href);
    }
    check(bool(p.videoRemoved) && bool(p.coverRemoved),'Check the project visibility settings.');
    list(p.removedImages,10);
    for (const item of p.removedImages) {
      obj(item,{id:'',index:0});
      check(item.id && Number.isInteger(item.index) && item.index>=0 && item.index<capacity,'Invalid removed photo.');
      media(item.id);
    }
    video(p.video);
    list(extraVideos,capacity-1);
    check(!extraVideos.length || p.video, 'Choose the first video.');
    const seen = new Set([p.video]);
    for (const id of extraVideos) {
      check(typeof id === 'string' && /^(https:\/\/|yt:)/.test(id), 'Choose a video link.');
      video(id);
      check(!seen.has(id), 'This video is already in the project.');
      seen.add(id);
    }
    check(typeof p.visible === 'boolean' && ['custom', ...initial.projects.map(x => x.illustration)].includes(p.illustration), 'Invalid project type.');
    text(p.name, 'project name');
    text(p.category, p.name + ' / category');
    text(p.description, p.name + ' / description', 3000, !p.href && !links.length && !p.video && !(work && p.images?.length));
    text(p.href, 'project link', 1500, false);
    text(p.linkText, 'link label', 100, Boolean(p.href));
    address(p.href);
    list(p.images, capacity);
    for (const id of p.images) { check(id, 'Empty photo.'); media(id); }
    list(memeImages,capacity+10);
    check(!memeImages.length || p.illustration === 'amar-salon', 'Check the post type.');
    for (const id of memeImages) {
      check(p.images.includes(id) || p.removedImages.some(item=>item.id===id), 'Check the meme photo.');
    }
    if (work!==undefined) {
      const fields={images:0,videos:0,entries:0,cover:0};
      const hasAudio=work?.audio!==undefined;
      obj(work,hasAudio?{...fields,audio:0}:fields);
      const folders=hasAudio?['images','videos','audio']:['images','videos'];
      check(Number.isInteger(work.cover)&&work.cover>=-1&&work.cover<p.images.length,'Choose a project cover.');
      for(const folder of folders){
        const names=work[folder];
        if(names===null)continue;
        list(names,50);
        const unique=new Set();
        for(const name of names){
          text(name,'category name',60);
          check(name.trim()&&name.trim()===name&&!unique.has(name.toLowerCase()),'Use a unique category name.');
          unique.add(name.toLowerCase());
        }
      }
      list(work.entries,500);
      const expected=new Set();
      p.images.forEach((_,i)=>expected.add('image:'+i));
      links.forEach((_,i)=>expected.add('link:'+i));
      if(p.video&&!p.videoRemoved)expected.add('video:0');
      check(!p.videoRemoved||!extraVideos.length,'Restore or replace the first video.');
      extraVideos.forEach((_,i)=>expected.add('video:'+(i+1)));
      if(p.illustration==='amar-salon')page.removed.posts.forEach((hidden,i)=>{
        if(!hidden)expected.add('post:'+i);
      });
      for(const entry of work.entries) {
        obj(entry,{kind:0,index:0,folder:0,category:0});
        const {kind,index,folder,category}=entry;
        check(folders.includes(folder)&&Array.isArray(work[folder]),'Choose a work folder.');
        check(typeof kind==='string'&&Number.isInteger(index)&&expected.delete(kind+':'+index),'Check the work item.');
        check(kind==='link'||folder===(kind==='video'?'videos':'images'),'Move this item to the correct folder.');
        check(category===''||work[folder].includes(category),'Choose a category from this folder.');
      }
      check(!expected.size,'Each work item needs a folder.');
    }
    list(p.technologies, 20);
    for (const tag of p.technologies) text(tag, 'tag', 80);
  }
  list(page.skillGroups, 20);
  for (const group of page.skillGroups) {
    if(group&&Object.hasOwn(group,'card')){
      obj(group,{...initial.skillGroups[0],card:0});
      obj(group.card,{title:0,description:0,tags:0});
      text(group.card.title,'skill card title',72,false);
      text(group.card.description,'skill card description',360,false);
      text(group.card.tags,'featured skills',320,false);
    }else obj(group, initial.skillGroups[0]);
    text(group.name, 'skill group'); text(group.skills, 'skills', 1600);
  }
  list(page.contacts, 20);
  for (const link of page.contacts) {
    obj(link, initial.contacts[0]);
    text(link.label, 'contact name'); text(link.href, 'contact link', 1500);
    address(link.href, true);
  }
}

export function publicPage(source) {
  const page = structuredClone(source);
  page.projects = page.projects.filter(p => p.visible);
  // Keep removed files available to the editor and history, out of the public response.
  if (page.removed.photo) page.profile.photo = '';
  if (page.removed.cv) page.profile.cv = '';
  if (page.removed.video) page.film.video = '';
  if (page.removed.poster || page.removed.video) page.film.poster = '';
  page.salon = page.salon.map((id,i)=>page.removed.posts[i] ? '' : id);
  for (const project of page.projects) {
    project.removedImages = [];
    if(project.work) {
      for(const key of ['images','videos','audio']){
        if(project.work[key]===undefined)continue;
        const used=new Set(project.work.entries.filter(ref=>ref.folder===key).map(ref=>ref.category));
        project.work[key]=used.size?project.work[key].filter(name=>used.has(name)):null;
      }
    }
    if (project.memeImages) project.memeImages = project.memeImages.filter(id=>project.images.includes(id));
    if (project.videoRemoved) {
      project.video = project.extraVideos?.shift() || '';
      if (project.video) project.videoRemoved = false;
    }
  }
  return page;
}
