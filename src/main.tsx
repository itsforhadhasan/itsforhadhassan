import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import portrait from './professional-portrait.jpg';
import probinLogo from './probin-nibash.png';
import healthLogo from './health-chain-logo.png';
import { initial, lines, media, snapshot, useSnapshot, formatTime, salonKeys, salonPreview, offline, type Portfolio, type PortfolioProject } from './portfolio';
import './styles.css';
import { PortraitScene } from './portrait-scene';
import {projectCover,manualCover} from './project-covers';
import {workForDisplay,shortDescription} from './project-view';
import { Player, youtubeId, youtubeLink } from './youtube';

const navigation = [
  ['Intro', '#featured'],
  ['Experience', '#experience'], ['Projects', '#work'], ['About', '#about'], ['Contact', '#contact'],
] as const;

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <svg aria-hidden="true" className={diagonal ? 'arrow diagonal' : 'arrow'} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>;
}

function CVLink({profile}:Pick<Portfolio,'profile'>) {
  return <a className="story-cv" aria-label="Download CV" href={snapshot && profile.cv ? media(profile.cv) : preview ? (profile.cv ? media(profile.cv) : "./Forhad-Hassan-CV.pdf?original=1") : "./Forhad-Hassan-CV.pdf"} download="Forhad-Hassan-CV.pdf"><span>Download</span>CV <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg></a>;
}

function Header({page}:{page:Portfolio}) {
  const {name} = page.profile;
  const showFilm=!page.removed.video;
  const networks=page.contacts.filter(c=>/^(linkedin|github)$/i.test(c.label) && url(c.href));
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
      <a href="#top" className="wordmark" aria-label={name + ', back to top'} onClick={() => setOpen(false)}>
        <span className="brand-tile" aria-hidden="true">{name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('')}</span>
        <span>{name.trim().split(' ')[0]}<b>.</b><small>Marketing & Tech</small></span>
      </a>
      <button type="button" className="menu-toggle" aria-controls="navigation" aria-expanded={open} ref={toggle} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'} <span aria-hidden="true">{open ? '×' : '+'}</span></button>
      <nav id="navigation" aria-label="Main navigation" data-open={open}>
        {navigation.filter(([,href])=>showFilm || href!=='#featured').map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
        <div className="networks">
          {networks.map(c=><a key={c.href} aria-label={c.label} title={c.label} href={c.href} target="_blank" rel="noreferrer">
            <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
              {c.label.toLowerCase()==='linkedin' ? <path d="M3 3h18a1 1 0 0 1 1 1v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1Zm2 7v9h3v-9Zm1.5-4.8a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 1 0 0-3.4ZM10 10v9h3v-5c0-2.5 3.5-2.7 3.5 0v5h3v-5.7c0-4.4-4.9-4.5-6.5-2.2V10Z" fillRule="evenodd"/> :
                <path d="M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.05c-3.06.66-3.71-1.3-3.71-1.3-.5-1.28-1.23-1.62-1.23-1.62-1-.69.08-.67.08-.67 1.1.08 1.68 1.14 1.68 1.14.98 1.68 2.57 1.2 3.2.92.1-.71.38-1.2.7-1.48-2.44-.28-5.01-1.23-5.01-5.44 0-1.21.43-2.19 1.13-2.96-.11-.28-.49-1.4.1-2.92 0 0 .92-.3 3.02 1.13a10.6 10.6 0 0 1 5.5 0c2.1-1.43 3.03-1.13 3.03-1.13.6 1.52.22 2.64.1 2.92.7.77 1.13 1.75 1.13 2.96 0 4.22-2.57 5.16-5.02 5.43.4.35.75 1.02.75 2.06v3c0 .29.2.64.76.53A11 11 0 0 0 12 1Z"/>}
            </svg>
          </a>)}
        </div>
      </nav>
      {!page.removed.cv && <CVLink profile={page.profile}/>}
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

  return <>
    <section className="story" aria-labelledby="intro-title">
      <div className="story-layout">
        <h1 id="intro-title">{profile.name}</h1>
        <PortraitScene headline={profile.headline} name={profile.name}
          photo={removed.photo ? null : profile.photo ? media(profile.photo) : portrait} original={!profile.photo} />
        <div className="story-actions">
          <a className="story-projects" href="#work">View projects <Arrow diagonal /></a>
          {!removed.video && <button className="story-watch" type="button" onClick={toggleIntro} aria-controls="intro-player">
              <i aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d={playing&&!code ? 'M2 1H6V15H2Z M10 1H14V15H10Z' : 'M3 1L15 8 3 15Z'} /></svg></i>
              {playing&&!code ? 'Pause intro' : 'Watch intro'} {!code && !external && <span>{formatTime(duration)}</span>}
            </button>}
          <a className="story-contact" href="#contact">Let’s connect <Arrow diagonal /></a>
        </div>
        <div className="story-meta">
          <span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="2.6"/></svg>{profile.location}</span>
          {company && <a href="#experience">Currently at {company}</a>}
        </div>
      </div>
    </section>
    <div className="story-bio wrap"><p className="intro-text">{split < 0 ? profile.intro : <>{profile.intro.slice(0, split)}<strong>{company}</strong>{profile.intro.slice(split + company.length)}</>}</p></div>
    {!removed.video && <figure className="featured-film wrap" id="featured" aria-labelledby="film-heading">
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
  </>;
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
    renderProjectWork:(element:HTMLElement,project:ReturnType<typeof workForDisplay>,posts:string[],file:typeof media,base:string)=>void;
  }
}

function ProjectCard({ project, posts, removedPosts }: { project: PortfolioProject; posts:string[]; removedPosts:boolean[] }) {
  const care = project.illustration === 'probin-logo';
  const reel = project.illustration === 'victory-day';
  const salon = project.illustration === 'amar-salon';
  const selected = salonPreview(removedPosts);
  const dialog=useRef<HTMLDialogElement>(null);
  const details=useRef<HTMLDialogElement>(null);
  const content=useRef<HTMLDivElement>(null);
  const gallery=workForDisplay(project,removedPosts,media);
  const total=gallery.work.entries.length;
  const openWork=()=>{
    if(!dialog.current)return;
    if(content.current){
      window.renderProjectWork(content.current,gallery,posts,media,'./amar-salon/');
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
  const style='linked-cover'+(salon&&image===cover&&!manualCover(project)&&!project.coverSource?' salon-banner':'');
  const visual=image ?
    <img src={image} alt="" loading="lazy" onError={()=>setFailed(prev=>[...prev,image])}/> :
    salon && selected.length ? <span className={'salon-cover tiles-'+selected.length}>
      {selected.map(i=><img key={i} src={posts[i]?media(posts[i]):'./amar-salon/'+salonKeys[i]+'.webp'} alt="" loading="lazy" />)}
    </span> : reel ? <img src="./sinodtech-victory-day.jpg" alt="" loading="lazy" /> :
    care || project.illustration==='health-chain-logo' ? <span className={'cover '+(care?'care':'health')}>
      <span className="cover-object"><span className="imprint"><img src={care?probinLogo:healthLogo} alt="" loading="lazy" /></span></span>
    </span> : <span className="word-cover">{project.name}</span>;
  const skills=!!project.technologies.length && <ul className="tools" aria-label="Tools and skills">
    {project.technologies.map(tool=><li key={tool}>{tool}</li>)}
  </ul>;
  return <article className="project">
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
        <button type="button" className="project-link details-action" aria-haspopup="dialog"
          onClick={()=>details.current?.showModal()}>Project details <Arrow diagonal /></button>
      </div>
    </div>
    <dialog className="library-dialog" data-items={total} ref={dialog} aria-label={project.name+' work'}
      onClose={event=>{
        if(event.target===event.currentTarget)content.current?.replaceChildren();
      }}>
      <div className="library-head"><strong>{project.name}</strong><button type="button" onClick={()=>dialog.current?.close()}>Close ×</button></div>
      <div ref={content}/>
    </dialog>
    <dialog ref={details} className="library-dialog project-details" aria-label={project.name+' details'}>
      <div className="library-head"><span className="eyebrow">Project details</span><button type="button" onClick={()=>details.current?.close()}>Close ×</button></div>
      <h3>{project.name}</h3>
      <p>{shortDescription({...project,description})}</p>
    </dialog>
  </article>;
}

function Work({ projects, salon, removed }: Pick<Portfolio, 'projects'|'salon'|'removed'>) {
  const visible=projects.filter(p=>p.visible);
  return <section className="work section-pad wrap" id="work" aria-labelledby="work-title">
    <div className="section-heading"><h2 id="work-title">Selected projects</h2></div>
    <div className="project-grid">{visible.map((project,i) => <ProjectCard project={project} posts={salon} removedPosts={removed.posts} key={i} />)}</div>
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
    <Header page={page} />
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
