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
  let folder='all',category=null;
  const shell=element('div','client-library');
  const tabs=element('div','library-tabs');
  const groups=element('div','library-types');
  const grid=element('div','library-sections');
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Work type');
  groups.setAttribute('role','group');groups.setAttribute('aria-label','Categories');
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
    for(const name of ['all','images','videos','audio','links']){
      const size=name==='all'?list.length:list.filter(item=>item.folder===name).length;
      if(size)tab(tabs,({all:'All work',images:'Images',videos:'Videos',audio:'Audio',links:'Links'})[name]+' · '+size,name===folder,()=>{folder=name;category=null});
    }
    // Preserve the order set in the editor. One category can contain both media types.
    const sections=new Map();
    const names=folder==='all'?[...(work.images||[]),...(work.videos||[]),...(work.audio||[])]:work[folder]||[];
    const keyOf=name=>name.trim().normalize('NFC').toLowerCase();
    for(const name of names){
      const key=keyOf(name);
      if(!sections.has(key))sections.set(key,{name,items:[]});
    }
    const other={name:'Other work',items:[]};
    for(const item of filtered){
      const name=item.category||'';
      const key=keyOf(name);
      if(!key){other.items.push(item);continue;}
      if(!sections.has(key))sections.set(key,{name,items:[]});
      sections.get(key).items.push(item);
    }
    for(const [key,block] of sections)if(!block.items.length)sections.delete(key);
    const named=sections.size>0;
    if(other.items.length)sections.set('',other);
    if(category!==null&&!sections.has(category))category=null;
    if(named){
      tab(groups,'All categories',category===null,()=>{category=null});
      for(const [key,block] of sections)tab(groups,block.name,key===category,()=>{category=key});
    }
    if(!list.length)grid.append(element('p','','No work to show yet.'));
    for(const [key,{name,items}] of sections){
      if(category!==null&&category!==key)continue;
      const section=element('div','library-category');
      if(named){
        const counts={image:0,video:0,'audio track':0,link:0};
        for(const item of items){
          const type=item.folder==='audio'?'audio track':item.folder==='videos'?'video':item.kind==='post'?'image':item.kind;
          counts[type]++;
        }
        const summary=Object.entries(counts).filter(([,n])=>n)
          .map(([type,n])=>n+' '+type+(n===1?'':'s')).join(' · ');
        const heading=element('div','library-heading');
        heading.append(element('h3','',name),element('span','',summary));
        section.append(heading);
      }
      const cards=element('div','library-items');
      const sectionPhotos=[];
      for(const ref of items){
        const card=makeCard(ref,sectionPhotos);
        if(card)cards.append(card);
      }
      section.append(cards);
      grid.append(section);
    }
  }
  function makeCard(ref,sectionPhotos){
    const {kind,index:i}=ref;
    const card=element('div','library-card');
    if(kind==='image'||kind==='post'){
      const key=(i<5?'p0':'m0')+(i%5+1);
      const title=kind==='post'&&!posts[i]?postNames[i]:(ref.category||'Image')+' '+(i+1);
      const src=kind==='image'?file(project.images[i]):posts[i]?file(posts[i]):base+key+'.webp';
      const n=sectionPhotos.push({title,src})-1;
      const button=action('',()=>{photos=sectionPhotos;show(n)});
      button.className='library-thumb';
      const image=element('img');
      image.src=src;image.alt=title;image.loading='lazy';
      button.append(image);
      card.append(button,element('strong','',title));
    }else{
      const video=kind==='video'?videos[i]:'';
      const id=ref.youtube||/^yt:([a-zA-Z0-9_-]{11})$/.exec(video)?.[1];
      const href=kind==='link'?project.links[i].href:id?'https://www.youtube.com/watch?v='+id:video;
      const title=ref.title||(kind==='link'?project.links[i].label:'Video '+(i+1));
      if(!href.startsWith('https://')){
        if(kind!=='video')return null;
        const player=element('video','library-thumb');
        player.src=file(video);player.controls=true;player.preload='metadata';player.playsInline=true;
        card.append(player,element('strong','',title));
      }else{
        const url=new URL(href);
        const audio=/\.(mp3|wav|m4a|aac|flac|ogg|opus)$/i.test(url.pathname);
        const movie=/\.(mp4|webm)$/i.test(url.pathname);
        if(audio||movie){
          const player=element(audio?'audio':'video',audio?'library-audio':'library-thumb');
          player.src=href;
          player.controls=true;
          player.preload='none';
          player.setAttribute('aria-label',title);
          if(movie)player.playsInline=true;
          player.onerror=()=>player.remove();
          card.append(player);
        }else if(id){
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
        if(!id&&!audio&&!movie){
          const icon=ref.folder==='audio'?'♫':ref.folder==='videos'?'▷':'↗';
          const thumb=element('b','library-thumb');
          thumb.setAttribute('aria-hidden','true');
          if(ref.preview){
            const image=element('img');
            image.src=ref.preview;image.alt='';image.loading='lazy';
            image.onerror=()=>{image.remove();thumb.textContent=icon};
            thumb.classList.add('link-preview');
            thumb.append(image);
            if(ref.folder==='videos')thumb.append(element('span','play-badge','▶'));
          }else thumb.textContent=icon;
          link.append(thumb);
        }
        const short=url.hostname.replace(/^www\./,'')+(url.pathname==='/'&&!url.search?'':'/…');
        link.append(element('strong','',title),element('span','',short+' ↗'));
        card.append(link);
      }
    }
    return card;
  }
  draw();
};
