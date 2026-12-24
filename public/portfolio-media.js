// Keep the original standalone pages usable on a static host as well.
(() => {
  const section = document.currentScript.dataset.page;
  const file = id => location.protocol === 'file:' && id.startsWith('blob:') ? id : '../api/media/' + id;
  function render(page) {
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
    if (section === 'salon') {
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
      for (const id of ['product','memes']) {
        const section = document.getElementById(id);
        const grid = section.querySelector('.spread');
        const visible = Array.from(grid.querySelectorAll('.tile'));
        const nav = document.querySelector('nav a[href="#'+id+'"]');
        nav.querySelector('small').textContent = String(visible.length).padStart(2,'0');
        if (visible.length < 5) {
          grid.replaceChildren(...visible);
          grid.classList.add('reduced');
          section.hidden = !visible.length;
          nav.hidden = !visible.length;
        }
      }
      if (page.removed.posts.every(Boolean)) {
        const note = document.createElement('p');
        note.textContent = 'No posts are currently available.';
        document.querySelector('main').append(note);
      }
      window.dispatchEvent(new Event('scroll'));
    }
    if (section === 'victory') {
      const project = page.projects.find(p => p.illustration === 'victory-day');
      if (!project) return;
      const cover = document.querySelector('.reel-cover');
      if (project.images[0]) cover.querySelector('img').src = file(project.images[0]);
      if (project.video && !project.videoRemoved) {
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
  if (window.parent !== window) {
    window.addEventListener('message',event => {
      if (event.source === window.parent && event.origin === location.origin && event.data?.type === 'draft') render(event.data.page);
    }, {once:true});
    window.parent.postMessage({type:'ready'},location.protocol==='file:'?'*':location.origin);
  } else if (location.protocol !== 'file:') {
    fetch('../api/portfolio',{cache:'no-store'}).then(r => r.json()).then(render).catch(()=>{});
  }
})();
