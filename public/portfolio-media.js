// Keep the original standalone pages usable on a static host as well.
(() => {
  const section = document.currentScript.dataset.page;
  let snapshot=false,overflow=[];
  const file = id => location.protocol === 'file:' && id.startsWith('blob:') ? id : !snapshot ? '../api/media/'+id :
    overflow.includes(id)||id.endsWith('.mp4')?'https://forhad-hassan.vercel.app/api/media/'+id:'https://raw.githubusercontent.com/itsforhadhasan/itsforhadhassan/main/archive/media/'+id;
  function outside(href,label){
    const a=document.createElement('a');
    a.href=href;a.target='_blank';a.rel='noreferrer';a.textContent=label+' ↗';
    a.style.cssText='display:inline-block;padding:14px 18px;margin:8px;border-radius:10px;background:#2347c9;color:white';
    return a;
  }
  function youtube(id,title) {
    if(id.startsWith('https://'))return outside(id,'Watch video');
    if (!/^yt:[A-Za-z0-9_-]{11}$/.test(id)) return null;
    const frame=document.createElement('iframe');
    frame.title=title;
    frame.src='https://www.youtube-nocookie.com/embed/'+id.slice(3);
    frame.allowFullscreen=true;
    frame.allow='encrypted-media; picture-in-picture; fullscreen';
    frame.style.cssText='display:block;aspect-ratio:16/9;width:100%;border:0;border-radius:12px';
    return frame;
  }
  function render(page) {
    const name=page.profile.name;
    const word=document.querySelector('.wordmark');
    if(word){
      word.firstChild.textContent=name.trim().split(' ')[0].toLowerCase();
      word.setAttribute('aria-label',name+' portfolio');
    }
    const project=page.projects.find(p=>p.visible && p.illustration===(section==='salon'?'amar-salon':'victory-day'));
    if(section!=='intro' && !project){
      const note=document.createElement('p'),back=document.createElement('a');
      note.textContent='This project is no longer on the portfolio.';
      back.href='../#work';
      back.textContent='View other projects';
      document.body.replaceChildren(note,back);
      document.title=name+' | Portfolio';
      return;
    }
    if (section === 'intro') {
      const {film,profile} = page;
      const player = document.querySelector('video');
      const credit = document.querySelector('.film-credit');
      const title = 'Meet ' + profile.name;
      document.title = title + ' | Video introduction';
      document.querySelector('#film-title').textContent = title;
      document.querySelector('.film-details p').textContent = page.job.role + ' at ' + page.job.company + ' · ' + page.about.year + ' · ' + page.about.university;
      if (page.removed.video) {
        player.pause();
        player.remove();
        credit.textContent = 'This video is currently unavailable.';
        return;
      }
      if(film.video.startsWith('https://')){
        player.pause();player.replaceWith(outside(film.video,'Watch video'));credit.textContent=film.credit;return;
      }
      const embedded=youtube(film.video,title);
      if(embedded){
        player.pause();
        player.replaceWith(embedded);
        credit.textContent=film.credit;
        const link=document.createElement('a');
        link.href='https://www.youtube.com/watch?v='+film.video.slice(3);
        link.textContent='Watch on YouTube ↗';
        credit.after(link);
        return;
      }
      function updateTime() {
        const seconds = Math.round(player.duration);
        const length = Number.isFinite(seconds) ? Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0') : '';
        credit.textContent = [length, !film.video && 'English captions', film.credit].filter(Boolean).join(' · ');
      }
      if (film.video) {
        player.removeAttribute('poster');
        player.querySelectorAll('source, track').forEach(node => node.remove());
        player.src = file(film.video);
        player.querySelector('a').href = player.src;
      }
      if (page.removed.poster) player.removeAttribute('poster');
      else if (film.poster) player.poster = file(film.poster);
      player.addEventListener('loadedmetadata', updateTime);
      updateTime();
    }
    if(section!=='intro'&&!project.work)for(const link of project.links||[]){
      if(link.href.startsWith('https://'))document.querySelector('main').append(outside(link.href,link.label));
    }
    if (section !== 'intro' && !project.work) {
      for (const [i, id] of (project.extraVideos || []).entries()) {
        const video = youtube(id, project.name + ' video ' + (i+2));
        if (video) {
          if (video.tagName === 'IFRAME') video.loading = 'lazy';
          else video.textContent = 'Watch video ' + (i+2) + ' ↗';
          document.querySelector('main').append(video);
        }
      }
    }
    if (section === 'salon') {
      document.title=project.name+' | '+name;
      if(project.name!=='Amar Salon ERP')document.querySelector('h1').textContent=project.name;
      if(project.description!==originalSalon)document.querySelector('.lead').textContent=project.description;
      if(project.work){
        document.querySelector('nav').hidden=true;
        if(project.description===originalSalon){
          const lead=document.querySelector('.lead');
          lead.textContent=lead.textContent.replace('ten square posts','posts');
        }
        window.renderProjectWork(document.querySelector('main'),project,page.salon,file,'./');
        return;
      }
      if(project.video&&!project.videoRemoved){
        const video=youtube(project.video,project.name)||document.createElement('video');
        if(video.tagName==='VIDEO'){
          video.controls=true;video.preload='metadata';video.playsInline=true;video.src=file(project.video);
          video.style.width='100%';
        }
        document.querySelector('main').prepend(video);
      }
      const tiles = Array.from(document.querySelectorAll('.tile'));
      tiles.forEach((tile, index) => {
        if (page.removed.posts[index]) {
          tile.remove();
          return;
        }
        const id = page.salon[index];
        if (!id) return;
        tile.href = file(id);
        const image = tile.querySelector('img');
        image.src = tile.href;
        image.alt = 'Amar Salon · ' + tile.querySelector('.caption').lastChild.textContent;
      });
      // The first five labels in each group belong to the original designs.
      const next = {product:6, memes:6};
      for (const photo of project.images) {
        const meme = project.memeImages?.includes(photo);
        const group = meme ? 'memes' : 'product';
        const label = meme ? 'Meme' : 'Product post';
        const tile = document.createElement('a');
        tile.className = 'tile extra-tile';
        tile.href = file(photo);
        tile.dataset.id = (meme ? 'M' : 'P') + String(next[group]++).padStart(2,'0');
        const image = document.createElement('img');
        image.src = tile.href;
        image.loading = 'lazy';
        image.alt = project.name + ' · ' + label + ' ' + tile.dataset.id;
        const caption = document.createElement('span');
        caption.className = 'caption';
        const number = document.createElement('span');
        number.textContent = tile.dataset.id;
        caption.append(number, label);
        tile.append(image, caption);
        document.querySelector('#'+group+' .spread').append(tile);
      }
      if (project.description === originalSalon && (project.images.length || page.removed.posts.some(Boolean))) {
        const lead = document.querySelector('.lead');
        lead.textContent = lead.textContent.replace('ten square posts','posts');
      }
      for (const id of ['product','memes']) {
        const section = document.getElementById(id);
        const grid = section.querySelector('.spread');
        const visible = Array.from(grid.querySelectorAll('.tile'));
        const nav = document.querySelector('nav a[href="#'+id+'"]');
        nav.querySelector('small').textContent = String(visible.length).padStart(2,'0');
        if (visible.length < 5 || grid.querySelector('.extra-tile')) {
          grid.replaceChildren(...visible);
          grid.classList.add('reduced');
          section.hidden = !visible.length;
          nav.hidden = !visible.length;
        }
      }
      if (page.removed.posts.every(Boolean) && !project.images.length && (!project.video || project.videoRemoved) && !project.extraVideos?.length) {
        const note = document.createElement('p');
        note.textContent = 'No posts are currently available.';
        document.querySelector('main').append(note);
      }
      window.dispatchEvent(new Event('scroll'));
    }
    if (section === 'victory') {
      const cover = document.querySelector('.reel-cover');
      document.title=project.name+' | '+name;
      if(project.name!=='Victory Day 2026 for SinodTech')document.querySelector('h1').textContent=project.name;
      if(project.category!=='Social media video')document.querySelector('.eyebrow').textContent=project.category;
      if(project.description!==originalReel){
        const paragraphs=document.querySelectorAll('.project-body > p:not(.eyebrow)');
        paragraphs[0].textContent=project.description;
        paragraphs[1].remove();
      }
      const button=document.querySelector('.hero-actions .primary');
      document.querySelector('.hero-actions .text-link').textContent='About '+name;
      if(/^https:\/\//i.test(project.href)){
        cover.href=button.href=project.href;
        button.textContent=project.linkText+' ↗';
        cover.setAttribute('aria-label',project.linkText);
      }else{cover.removeAttribute('href');button.remove()}
      if(project.work){
        const image=project.images[project.work.cover];
        if(image)cover.querySelector('img').src=file(image);
        else if(project.coverRemoved)cover.remove();
        const library=document.createElement('div');
        document.querySelector('main').append(library);
        window.renderProjectWork(library,project,page.salon,file,'../amar-salon/');
        return;
      }
      if (project.images[0]) cover.querySelector('img').src = file(project.images[0]);
      const first = project.video && !project.videoRemoved ? 0 : 1;
      for (const id of project.images.slice(first)) {
        const photo = document.createElement('a');
        photo.href = file(id);
        const image = document.createElement('img');
        image.src = photo.href;
        image.alt = project.name + ' image ' + (project.images.indexOf(id)+1);
        image.loading = 'lazy';
        image.style.cssText = 'width:100%;height:auto;border-radius:12px';
        photo.append(image);
        document.querySelector('main').append(photo);
      }
      if (project.video && !project.videoRemoved) {
        const embedded=youtube(project.video,project.name);
        if(embedded){cover.replaceWith(embedded);return;}
        const video = document.createElement('video');
        video.controls = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.src = file(project.video);
        video.className = 'project-video';
        if (project.images[0]) video.poster = file(project.images[0]);
        cover.replaceWith(video);
      } else if (project.coverRemoved && !project.images.length) cover.remove();
    }
  }
  const originalSalon="I designed five product posts and five memes for Amar Salon’s Facebook page. A barber carrying a giant receipt shows how the software cuts paperwork. A Bangla joke asks why anyone still flips through a notebook to find a booking.";
  const originalReel="I created a Facebook reel for Bangladesh’s Victory Day. A red circle becomes the backdrop for the National Martyrs’ Memorial as its green lines rise into view.";
  if (window.parent !== window) {
    window.addEventListener('message',event => {
      if (event.source === window.parent && event.origin === location.origin && event.data?.type === 'draft') render(event.data.page);
    }, {once:true});
    window.parent.postMessage({type:'ready'},location.protocol==='file:'?'*':location.origin);
  } else if (location.protocol !== 'file:') {
    fetch('../api/portfolio',{cache:'no-store'}).then(r => {if(!r.ok)throw Error();return r.json()})
      .catch(async()=>{snapshot=true;overflow=await fetch('../published/overflow.json',{cache:'no-store'}).then(r=>r.json()).catch(()=>[]);return fetch('../published/page.json',{cache:'no-store'}).then(r=>r.json())}).then(render).catch(()=>{});
    if(typeof BroadcastChannel!=='undefined'){
      const channel=new BroadcastChannel('portfolio-published');
      channel.onmessage=()=>location.reload();
    }
  }
})();
