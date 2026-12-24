import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import portrait from './professional-portrait.jpg';
import probinLogo from './probin-nibash.png';
import healthLogo from './health-chain-logo.png';
import { initial, lines, media, snapshot, useSnapshot, formatTime, salonKeys, salonPreview, offline, type Portfolio, type PortfolioProject } from './portfolio';
import './styles.css';
import {projectCover,manualCover,coverSource,savedPreview} from './project-covers';
import {library as projectLibrary, videos, isAudioURL} from './work-library';
import { Player, youtubeId, youtubeLink } from './youtube';

const navigation = [
  ['Featured', '#featured'],
  ['Experience', '#experience'], ['Projects', '#work'], ['About', '#about'], ['Contact', '#contact'],
] as const;

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <svg aria-hidden="true" className={diagonal ? 'arrow diagonal' : 'arrow'} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>;
}

function Header({ name, showFilm }: { name: string; showFilm:boolean }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [open]);
  return <header className="site-header">
    <div className="wrap header-inner">
      <a href="#top" className="wordmark" aria-label={name + ', back to top'} onClick={() => setOpen(false)}>{name.trim().split(' ')[0].toLowerCase()}<span>.</span></a>
      <button type="button" className="menu-toggle" aria-controls="navigation" aria-expanded={open} ref={toggle} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'} <span aria-hidden="true">{open ? '×' : '+'}</span></button>
      <nav id="navigation" aria-label="Main navigation" data-open={open}>
        {navigation.filter(([,href])=>showFilm || href!=='#featured').map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}{href === '#contact' && <Arrow diagonal />}</a>)}
      </nav>
    </div>
  </header>;
}

function Hero({ profile, company, preview, film, removed }: { removed: Portfolio['removed']; film: Portfolio['film']; profile: Portfolio['profile']; company: string; preview: boolean }) {
  const split = company ? profile.intro.indexOf(company) : -1;
  const player = useRef<HTMLVideoElement>(null);
  const external=film.video.startsWith('https://');
  const code=youtubeId(film.video);
  const movie = external ? film.video : code ? youtubeLink(code) : film.video ? media(film.video) : './forhad-intro.mp4?v=e0d4bb68';
  const poster = removed.poster ? undefined : film.poster ? media(film.poster) : film.video ? undefined : './intro-cover.jpg?v=e0d4bb68';
  const [duration,setDuration] = useState(film.video ? NaN : 63);
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  function toggleIntro() {
    if(external){window.open(movie,'_blank','noopener,noreferrer');return}
    if(code){setPlaying(true);document.getElementById('intro-player')?.scrollIntoView({block:'nearest'});return}
    const video = player.current;
    if (!video || video.error) {
      window.location.assign(preview?movie:'./intro/');
      return;
    }
    if (!video.paused) {
      video.pause();
      return;
    }
    video.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    void video.play().catch(() => video.focus());
  }

  return <section className={removed.video?'hero wrap text-only':'hero wrap'} aria-labelledby="intro-title">
    <div className="hero-heading">
      <div className="intro-name">
        {!removed.photo && <img src={profile.photo ? media(profile.photo) : portrait} alt={profile.name} width="56" height="56" />}
        <div><strong>{profile.name}</strong><span>{profile.location}</span></div>
      </div>
      <h1 id="intro-title">{profile.headline}</h1>
    </div>
    {!removed.video && <figure className="featured-film" id="featured" aria-labelledby="film-heading">
      <figcaption>
        <h2 id="film-heading">Featured video</h2>
        <a href={preview?movie:"./intro/"} aria-label="Open the video introduction on its own page">Open video <Arrow diagonal /></a>
      </figcaption>
      {external ? <a className="outside-video" id="intro-player" href={movie} target="_blank" rel="noreferrer">{poster && <img src={poster} alt=""/>}<span>Watch video ↗</span></a> : code ? <div id="intro-player"><Player title={'Meet '+profile.name} code={code} poster={poster} active={playing} onPlay={()=>setPlaying(true)}/></div> :
      <video ref={player} id="intro-player" width="1920" height="1080" poster={poster}
        preload="metadata" controls playsInline src={movie} onLoadedMetadata={e=>setDuration(e.currentTarget.duration)}
        aria-label={"Meet " + profile.name}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)} onError={() => { setPlaying(false); setUnavailable(true); }}>
        {!film.video && <track kind="captions" label="English" srcLang="en" src="./intro.vtt?v=e0d4bb68" />}
        <a href={movie}>Watch my introduction</a>
      </video>}
      <p className="film-note">
        {external ? 'External video' : code ? <a href={movie} target="_blank" rel="noreferrer">Watch on YouTube ↗</a> : unavailable ? <a href={movie}>Open the MP4 directly</a> : film.video ? formatTime(duration) : 'English captions'}
        <span>{film.credit}</span>
      </p>
    </figure>}
    <div className="hero-details">
      <p className="intro-text">{split < 0 ? profile.intro : <>{profile.intro.slice(0, split)}<strong>{company}</strong>{profile.intro.slice(split + company.length)}</>}</p>
      <div className="hero-actions">
        {!removed.video && <button className="primary watch-intro" type="button" onClick={toggleIntro} aria-controls="intro-player">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d={playing&&!code ? 'M2 1H6V15H2Z M10 1H14V15H10Z' : 'M3 1L15 8 3 15Z'} /></svg>
          {playing&&!code ? 'Pause intro' : 'Watch intro'} {!code && !external && <span>{formatTime(duration)}</span>}
        </button>}
        {!removed.cv && <a className="text-link" href={snapshot && profile.cv ? media(profile.cv) : preview ? (profile.cv ? media(profile.cv) : "./Forhad-Hassan-CV.pdf?original=1") : "./Forhad-Hassan-CV.pdf"} download="Forhad-Hassan-CV.pdf">Download CV <span aria-hidden="true">↓</span></a>}
        <a className="browse-work" href="#work">Explore projects <Arrow /></a>
      </div>
    </div>
  </section>;
}

function Experience({ job }: { job: Portfolio['job'] }) {
  return <section id="experience" className="experience" aria-labelledby="experience-title">
    <div className="wrap experience-inner">
      <h2 className="eyebrow" id="experience-title">Work experience</h2>
      <div className="experience-details">
        <div className="experience-role"><span>{job.role}</span>{job.url ? <a href={url(job.url)}>{job.company} <Arrow diagonal /></a> : <strong>{job.company}</strong>}</div>
        <ul className="experience-responsibilities">
          {lines(job.responsibilities).map((duty, i) => <li key={i}>{duty}</li>)}
        </ul>
      </div>
      <span className="present">{job.period}<br />{job.location}</span>
    </div>
  </section>;
}

function url(value: string) {
  return /^(https:\/\/|tel:)/i.test(value) || ['./amar-salon/', './victory-day/', './intro/'].includes(value) ? value : undefined;
}

declare global {
  interface Window {
    renderProjectWork:(element:HTMLElement,project:PortfolioProject,posts:string[],file:typeof media,base:string)=>void;
  }
}

function ProjectCard({ project, posts, removedPosts, wide }: { wide:boolean; project: PortfolioProject; posts:string[]; removedPosts:boolean[] }) {
  const care = project.illustration === 'probin-logo';
  const reel = project.illustration === 'victory-day';
  const salon = project.illustration === 'amar-salon';
  const selected = salonPreview(removedPosts);
  const dialog=useRef<HTMLDialogElement>(null);
  const details=useRef<HTMLDialogElement>(null);
  const content=useRef<HTMLDivElement>(null);
  const work=projectLibrary(project,removedPosts);
  const total=work.entries.length;
  const openWork=()=>{
    if(!dialog.current)return;
    if(total && content.current){
      window.renderProjectWork(content.current,{...project,work},posts,media,'./amar-salon/');
    }
    dialog.current.showModal();
    dialog.current.scrollTop=0;
  };
  const bundled = initial.projects.find(p=>p.illustration==='amar-salon');
  const description = salon && project.description===bundled?.description && (project.images.length || removedPosts.some(Boolean))
    ? project.description.replace('five product posts and five memes','social media posts') : project.description;
  const cover=projectCover(project,media);
  const [failed,setFailed]=useState<string[]>([]);
  const first=project.images[0]?media(project.images[0]):'';
  const image=[cover,first].find(src=>src&&!failed.includes(src))||'';
  const preview=[savedPreview(coverSource(project)),image].find(src=>src&&!failed.includes(src));
  const style='linked-cover'+(salon&&image===cover&&!manualCover(project)&&!project.coverSource?' salon-banner':'');
  const visual=image ?
    <img src={image} alt="" loading="lazy" onError={()=>setFailed(prev=>[...prev,image])}/> :
    salon && selected.length ? <span className={'salon-cover tiles-'+selected.length}>
      {selected.map(i=><img key={i} src={posts[i]?media(posts[i]):'./amar-salon/'+salonKeys[i]+'.webp'} alt="" loading="lazy" />)}
    </span> : reel ? <img src="./sinodtech-victory-day.jpg" alt="" loading="lazy" /> :
    care || project.illustration==='health-chain-logo' ? <span className={'cover '+(care?'care':'health')}>
      <span className="cover-object"><span className="imprint"><img src={care?probinLogo:healthLogo} alt="" loading="lazy" /></span></span>
    </span> : <span className="word-cover">{project.name}</span>;
  const detailPage=salon?'./amar-salon/':reel?'./victory-day/':undefined;
  const href=url(project.href);
  const mainLink=href && href!==detailPage && !project.links?.some(item=>item.href===href) &&
    !videos(project).some(id=>(youtubeId(id)?youtubeLink(youtubeId(id)):id)===href) ? href : '';
  const label=project.linkText.trim();
  const linkText=!label || /^(view work|view all 10 posts|project details)$/i.test(label)?'Open project':label;
  const skills=!!project.technologies.length && <ul className="tools" aria-label="Tools and skills">
    {project.technologies.map(tool=><li key={tool}>{tool}</li>)}
  </ul>;
  return <article className={wide ? 'project reel' : 'project'}>
    <button type="button" className={style} onClick={openWork} aria-label={'View work for '+project.name} aria-haspopup="dialog">{visual}</button>
    <div className="project-body">
      <p className="eyebrow">{project.category}</p>
      <h3>{project.name}</h3>
      {description && <p className="project-description">{description}</p>}
      {skills}
      <div className="project-links">
        <button type="button" className="project-link work-action" aria-haspopup="dialog" onClick={openWork}>
          View work{total>0?' ('+total+')':''} <Arrow diagonal />
        </button>
        {detailPage ? <a className="project-link" href={detailPage}>Project details <Arrow diagonal /></a> :
          <button type="button" className="project-link" aria-haspopup="dialog" onClick={()=>details.current?.showModal()}>Project details <Arrow diagonal /></button>}
      </div>
    </div>
    <dialog className={'library-dialog'+(total?'':' work-preview')} data-items={total} ref={dialog} aria-label={project.name+' work'}
      onClose={event=>{
        if(event.target!==event.currentTarget)return;
        content.current?.replaceChildren();
        event.currentTarget.querySelectorAll<HTMLMediaElement>('audio,video').forEach(node=>node.pause());
      }}>
      <div className="library-head"><strong>{project.name}</strong><button type="button" onClick={()=>dialog.current?.close()}>Close ×</button></div>
      <div className={'work-summary'+(total?' with-gallery':'')}>
        {!total && preview && <img alt={project.name+' preview'} src={preview} loading="lazy" onError={()=>setFailed(prev=>[...prev,preview])}/>}
        {mainLink && <>
          {isAudioURL(mainLink) && <audio controls preload="none" src={mainLink} aria-label={linkText}/>}
          {/^https:\/\/[^?#]+\.(mp4|webm)(?:[?#]|$)/i.test(mainLink) &&
            <video controls playsInline preload="none" src={mainLink} aria-label={linkText}/>}
          <a className={total?'text-link':'primary'} href={mainLink} target="_blank" rel="noopener noreferrer">{linkText} <Arrow diagonal /></a>
        </>}
        {!total && !mainLink && !preview && <p>{description||'No work has been added yet.'}</p>}
      </div>
      {total>0 && <div ref={content}/>}
    </dialog>
    {!detailPage && <dialog ref={details} className="library-dialog work-preview project-details" aria-label={project.name+' details'}>
      <div className="library-head"><strong>Project details</strong><button type="button" onClick={()=>details.current?.close()}>Close ×</button></div>
      <div className="work-summary">
        {image && <img alt="" src={image} loading="lazy"/>}
        <div><p className="eyebrow">{project.category}</p><h3>{project.name}</h3></div>
        {description && <p>{description}</p>}
        {skills}
        <button type="button" className="primary" onClick={()=>{details.current?.close();openWork()}}>View work <Arrow diagonal /></button>
      </div>
    </dialog>}
  </article>;
}

function Work({ projects, salon, removed }: Pick<Portfolio, 'projects'|'salon'|'removed'>) {
  const visible=projects.filter(p=>p.visible);
  const wide=visible.map(p=>['amar-salon','victory-day'].includes(p.illustration));
  // A single card before a wide project should fill its row after reordering.
  for(let i=0;i<wide.length;i++){
    if(!wide[i] && wide[i+1]===false)i++;
    else wide[i]=true;
  }
  return <section className="work section-pad wrap" id="work" aria-labelledby="work-title">
    <div className="section-heading"><h2 id="work-title">Selected projects</h2></div>
    <div className="project-grid">{visible.map((project,i) => <ProjectCard wide={wide[i]} project={project} posts={salon} removedPosts={removed.posts} key={i} />)}</div>
  </section>;
}

function About({ about, skillGroups }: Pick<Portfolio, 'about' | 'skillGroups'>) {
  return <section id="about" className="about section-pad" aria-labelledby="about-title">
    <div className="wrap about-grid">
      <div className="section-heading"><h2 id="about-title">About me</h2>
        {lines(about.bio).map((line,i) => <p key={i}>{line}</p>)}
      </div>
      <div className="about-details">
        <div className="detail-row"><h3>Education</h3><div><p>{about.degree}</p>{about.url ? <a href={url(about.url)}>{about.university} <Arrow diagonal /></a> : <span>{about.university}</span>}<small>{about.year}</small></div></div>
        <div className="detail-row"><h3>Training</h3><div><p>{about.course}</p><span>{about.provider}</span><small>{about.duration}</small></div></div>
        <div className="detail-row"><h3>Open to work</h3><div><p>{about.roles}</p><span>{about.availability}</span></div></div>
        <div className="detail-row"><h3>Skills</h3><div>
          <dl className="skill-groups">{skillGroups.map(({ name, skills }, i) => <div key={i}><dt>{name}</dt><dd>{skills}</dd></div>)}</dl>
        </div></div>
        <div className="detail-row"><h3>Languages</h3><div><p>{about.languages}</p></div></div>
      </div>
    </div>
  </section>;
}

function Contact({ email, contacts, name }: Pick<Portfolio, 'email' | 'contacts'> & {name: string}) {
  return <footer className="contact" id="contact">
    <div className="wrap">
      <div className="contact-main">
        <div className="section-heading"><h2>Get in touch</h2>
          <a className="email" href={'mailto:' + email}>{email} <Arrow diagonal /></a>
        </div>
        <ul aria-label="Other contact options">{contacts.map(({ label, href }, i) => <li key={i}><a href={url(href)}>{label} <Arrow diagonal /></a></li>)}</ul>
      </div>
      <div className="footer-line"><span>{name}</span><a href="#top">Back to top ↑</a></div>
    </div>
  </footer>;
}

const preview = window.parent !== window && (offline || new URLSearchParams(location.search).has('preview'));

function App() {
  const [page, setPage] = useState<Portfolio>(initial);
  const [ready,setReady]=useState(offline || preview || location.hostname!=='forhad-hassan.vercel.app');
  useEffect(() => {
    if (preview) {
      const receive = (event: MessageEvent) => {
        if ((event.origin === location.origin || (offline && event.origin==='null')) && event.source === window.parent && event.data?.type === 'draft')
          setPage(event.data.page);
      };
      window.addEventListener('message', receive);
      window.parent.postMessage({type:'ready'}, offline?'*':location.origin);
      return () => window.removeEventListener('message', receive);
    }
    if(offline) return;
    let controller:AbortController|undefined, hadLive=false;
    const refresh = async () => {
      controller?.abort();
      controller=new AbortController();
      const signal=controller.signal;
      for(const fallback of [false,true]){
        if(signal.aborted || (fallback && hadLive)) return;
        try {
          const res=await fetch(fallback?'./published/page.json':'./api/portfolio',{cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])});
          if(!res.ok) continue;
          const data=await res.json();
          const overflow=fallback?await fetch('./published/overflow.json',{cache:'no-store',signal}).then(r=>r.json()).catch(()=>[]):[];
          if(!signal.aborted && data?.profile){
            useSnapshot(fallback,overflow);
            hadLive=!fallback;
            setPage(data);
            setReady(true);
            return;
          }
        } catch { /* Keep the last known page if the network is unavailable. */ }
      }
      if(!signal.aborted) setReady(true);
    };
    const channel=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('portfolio-published'):null;
    channel?.addEventListener('message',refresh);
    const restore=(event:PageTransitionEvent)=>{if(event.persisted)void refresh()};
    void refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow',restore);
    return () => { controller?.abort();channel?.close();window.removeEventListener('pageshow',restore);window.removeEventListener('focus', refresh); };
  }, []);
  useEffect(() => {
    document.title = page.profile.name + ' | ' + page.profile.headline.replace(/\s+/g,' ') + ' Portfolio';
    document.querySelector('meta[name="description"]')?.setAttribute('content', page.profile.intro);
  }, [page]);

  useEffect(() => {
    // Return links from project pages can resolve before React mounts the sections.
    const section = window.location.hash.slice(1);
    if (section) document.getElementById(section)?.scrollIntoView({ behavior: 'instant' });
  }, [ready]);

  if(!ready)return <div className="wrap" style={{paddingBlock:40}} role="status">Loading portfolio…</div>;
  return <div id="top">
    <a className="skip" href="#intro-title">Skip to content</a>
    <Header name={page.profile.name} showFilm={!page.removed.video} />
    <main>
      <Hero removed={page.removed} key={page.film.video+String(page.removed.video)} film={page.film} profile={page.profile} company={page.job.company} preview={preview} />
      <Experience job={page.job} />
      <Work removed={page.removed} salon={page.salon} projects={page.projects} />
      <About about={page.about} skillGroups={page.skillGroups} />
    </main>
    <Contact contacts={page.contacts} email={page.email} name={page.profile.name} />
  </div>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
