// The project dialog and individual project pages use the same gallery.
window.renderProjectWork = function(root,project,posts,file,base) {
  const work=project.work;
  const list=work.entries;
  const videos=[project.videoRemoved?'':project.video,...(project.extraVideos||[])].filter(Boolean);
  const postNames=['Cut the paperwork','Your salon at a glance','Why us?','Income and expenses','All-in-one ERP',
    'Top class','No thanks','Keeping accounts','Finding customers','Booking by notebook'];
  const element=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text)node.textContent=text;
    return node;
  };
  let folder='all',category='';
  const shell=element('div','client-library');
  const tabs=element('div','library-tabs');
  const groups=element('div','library-types');
  const grid=element('div','library-items');
  const viewer=element('dialog','library-viewer');
  viewer.setAttribute('aria-label','Image viewer');
  const photo=element('img');
  const controls=element('div','library-controls');
  const count=element('span');
  const action=(label,handler)=>{
    const button=element('button','',label);
    button.type='button';
    button.onclick=handler;
    return button;
  };
  const close=action('Close ×',()=>viewer.close());
  const previous=action('← Previous',()=>show(index-1));
  const next=action('Next →',()=>show(index+1));
  controls.append(previous,count,next);
  const original=element('a','','Open full image ↗');
  original.target='_blank';original.rel='noopener noreferrer';
  viewer.append(close,photo,controls,original);
  shell.append(tabs,groups,grid,viewer);
  root.replaceChildren(shell);
  let photos=[],index=0;
  function show(i){
    index=(i+photos.length)%photos.length;
    photo.src=photos[index].src;
    original.href=photo.src;
    photo.alt=photos[index].title;
    count.textContent=(index+1)+' / '+photos.length;
    next.hidden=previous.hidden=photos.length<2;
    if(!viewer.open)viewer.showModal();
  }
  viewer.onkeydown=e=>{
    if(e.key==='ArrowRight')show(index+1);
    if(e.key==='ArrowLeft')show(index-1);
  };
  function tab(parent,title,active,handler){
    const button=action(title,()=>{handler();draw();(parent===tabs?tabs:groups).querySelector('[aria-pressed=true]')?.focus({preventScroll:true})});
    button.setAttribute('aria-pressed',String(active));
    parent.append(button);
  }
  function draw(){
    tabs.replaceChildren();
    groups.replaceChildren();
    grid.replaceChildren();
    photos=[];
    const filtered=folder==='all'?list:list.filter(ref=>ref.folder===folder);
    for(const name of ['all','images','videos']){
      const size=name==='all'?list.length:list.filter(item=>item.folder===name).length;
      if(size)tab(tabs,({all:'All work',images:'Images',videos:'Videos'})[name]+' · '+size,name===folder,()=>{folder=name;category=''});
    }
    if(folder!=='all'){
      const names=(work[folder]||[]).filter(name=>filtered.some(item=>item.category===name));
      if(names.length)for(const name of ['',...names])tab(groups,name||'All categories',category===name,()=>{category=name});
    }
    if(!list.length)grid.append(element('p','','No work to show yet.'));
    for(const ref of filtered){
      if(category&&ref.category!==category)continue;
      const {kind,index:i}=ref;
      const card=element('div','library-card');
      const info=element('small','',ref.category||(ref.folder==='images'?'Images':'Videos'));
      if(kind==='image'||kind==='post'){
        const key=(i<5?'p0':'m0')+(i%5+1);
        const title=kind==='post'&&!posts[i]?postNames[i]:(ref.category||'Image')+' '+(i+1);
        const src=kind==='image'?file(project.images[i]):posts[i]?file(posts[i]):base+key+'.webp';
        const n=photos.push({title,src})-1;
        const button=action('',()=>show(n));
        button.className='library-thumb';
        const image=element('img');
        image.src=src;image.alt=title;image.loading='lazy';
        button.append(image);
        card.append(button,info,element('strong','',title));
      }else{
        const video=kind==='video'?videos[i]:'';
        const id=/^yt:([a-zA-Z0-9_-]{11})$/.exec(video)?.[1];
        const href=kind==='link'?project.links[i].href:id?'https://www.youtube.com/watch?v='+id:video;
        const title=kind==='link'?project.links[i].label:'Video '+(i+1);
        if(!href.startsWith('https://')){
          if(kind!=='video')continue;
          const player=element('video','library-thumb');
          player.src=file(video);player.controls=true;player.preload='metadata';player.playsInline=true;
          card.append(player,info,element('strong','',title));
        }else{
          if(id){
            const play=action('',()=>{
              const player=element('iframe','library-thumb');
              player.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&playsinline=1';
              player.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
              player.allowFullscreen=true;player.title=title;
              play.replaceWith(player);
            });
            play.className='library-thumb library-play';
            play.setAttribute('aria-label','Play '+title);
            const image=element('img');
            image.onerror=()=>image.remove();
            image.src='https://i.ytimg.com/vi/'+id+'/hqdefault.jpg';image.alt='';image.loading='lazy';
            play.append(image,element('span','','▶'));
            card.append(play);
          }
          const link=element('a','library-url');
          link.href=href;link.title=href;link.target='_blank';link.rel='noopener noreferrer';
          if(!id)link.append(element('b','library-thumb',video?'▷':'↗'));
          const url=new URL(href);
          const short=url.hostname.replace(/^www\./,'')+(url.pathname==='/'&&!url.search?'':'/…');
          link.append(info,element('strong','',title),element('span','',short+' ↗'));
          card.append(link);
        }
      }
      grid.append(card);
    }
  }
  draw();
};
