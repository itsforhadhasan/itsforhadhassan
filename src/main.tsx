import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import portrait from './professional-portrait.jpg';
import probinLogo from './probin-nibash.png';
import healthLogo from './health-chain-logo.png';
import { defaultLabels, initial, lines, media, snapshot, useSnapshot, formatTime, salonKeys, salonPreview, offline, type Portfolio, type PortfolioProject } from './portfolio';
import './styles.css';
import { Career, MediaWork, Expertise, Education, Notes, Outreach, usePageMotion } from './portfolio-sections';
import { PortraitScene } from './portrait-scene';
import { BrandStrip } from './brand-strip';
import { ProjectFlow, type Slide } from './project-flow';
import {projectCover,manualCover} from './project-covers';
import {projectPaint} from './project-color';
import {workForDisplay,shortDescription} from './project-view';
import {projectPath,resolveProject} from './project-links';
import './project-page.css';
import { Player, youtubeId, youtubeLink } from './youtube';

const navigation = [
  ['Experience','#experience'], ['Projects','#work'], ['Performance','#performance'],
  ['Knowledge','#knowledge'], ['Education','#education'], ['Contact','#contact'],
] as const;

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <svg aria-hidden="true" className={diagonal ? 'arrow diagonal' : 'arrow'} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>;
}

function CVLink({profile}:Pick<Portfolio,'profile'>) {
  return <a className="story-cv" aria-label="Download CV" href={snapshot && profile.cv ? media(profile.cv) : preview ? (profile.cv ? media(profile.cv) : "./Forhad-Hassan-CV.pdf?original=1") : "./Forhad-Hassan-CV.pdf"} download="Forhad-Hassan-CV.pdf"><span>Download</span>CV <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg></a>;
}

function Header({page}:{page:Portfolio}) {
  const {name} = page.profile;
  const active=usePageMotion(navigation);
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
        {navigation.map(([label, href]) => <a key={href} href={href} aria-current={active===href?"location":undefined} onClick={() => setOpen(false)}>{label}</a>)}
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

function Hero({ profile, company, preview, film, removed, children, bio, slides, labels }: { slides?:string[]; labels?:Portfolio["labels"]; children:React.ReactNode; bio:string; removed: Portfolio['removed']; film: Portfolio['film']; profile: Portfolio['profile']; company: string; preview: boolean }) {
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
        <PortraitScene extraSlides={slides} headline={profile.headline} name={profile.name}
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
    {children}
    <section className="profile-film" id="about" data-film={!removed.video}>
    <div className="story-bio wrap"><small className="pf-mono">{labels?.about??defaultLabels.about}</small><p className="intro-text">{split < 0 ? profile.intro : <>{profile.intro.slice(0, split)}<strong>{company}</strong>{profile.intro.slice(split + company.length)}</>}</p>
      {bio && bio.trim()!==profile.intro.trim() && <details className="pf-bio">
        <summary>More about me</summary>
        {lines(bio).map((line,i)=><p key={i}>{line}</p>)}
      </details>}
    </div>
    {!removed.video && <figure className="featured-film wrap" id="featured" aria-labelledby="film-heading">
      <figcaption>
        <h2 id="film-heading">{labels?.featured??defaultLabels.featured}</h2>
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
    </section>
  </>;
}

function url(value: string) {
  return /^(https:\/\/|tel:)/i.test(value) || ['./amar-salon/', './victory-day/', './intro/'].includes(value) ? value : undefined;
}

declare global {
  interface Window {
    renderProjectWork:(element:HTMLElement,project:ReturnType<typeof workForDisplay>,posts:string[],file:typeof media,base:string)=>void;
  }
}

function ProjectCard({ project, posts, removedPosts, number, slide }: {
  project: PortfolioProject; posts:string[]; removedPosts:boolean[]; number:number; slide?:Slide;
}) {
  const care = project.illustration === 'probin-logo';
  const reel = project.illustration === 'victory-day';
  const salon = project.illustration === 'amar-salon';
  const selected = salonPreview(removedPosts);
  const dialog=useRef<HTMLDialogElement>(null);
  const details=useRef<HTMLDialogElement>(null);
  const content=useRef<HTMLDivElement>(null);
  const gallery=workForDisplay(project,removedPosts,media);
  const total=gallery.work.entries.length;
  const standalone=!preview&&!offline;
  const href=projectPath(project);
  const openWork=()=>{
    if(standalone){window.location.assign(href);return;}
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
  // Use the same artwork in both views. An admin cover always wins.
  const original = initial.projects.find(p=>p.illustration===project.illustration);
  const useArtwork = !manualCover(project) && !project.coverSource && !project.linkCover?.id && original?.href===project.href;
  const lead = selected[0];
  const poster = !useArtwork ? '' : project.illustration==='health-chain-logo' ? healthLogo
    : reel ? './sinodtech-victory-day.jpg'
    : salon && lead!==undefined ? (posts[lead]?media(posts[lead]):'./amar-salon/'+salonKeys[lead]+'.webp') : '';
  const image=[poster,cover,first].find(src=>src&&!failed.includes(src))||'';
  const active = !slide || slide.offset === 0;
  const video = gallery.work.entries.some(item=>item.folder==='videos');
  // Keep square artwork legible in portrait cards. Special crops are tied to
  // these specific originals so replacing the cover also resets the framing.
  const [square,setSquare]=useState('');
  const framing = image.endsWith('eb441ac11535ac6cfbb0232d9a6c1fd8bde317f03d7a6e72f7900e013c5085e3.webp') ? 'portrait'
    : image.endsWith('9814632a047a3e94f499f6a5e6429524cd698e850ca349e962eecefd0081ae37.webp') ? 'headline'
    : image && image===square ? 'poster' : 'photo';
  const visual=image ?
    <img key={image} src={image} alt="" loading="lazy" onLoad={({currentTarget:img})=>{
      if(img.naturalWidth===img.naturalHeight)setSquare(image);
    }} onError={()=>setFailed(prev=>[...prev,image])}/> :
    salon && selected.length ? <span className={'salon-cover tiles-'+selected.length}>
      {selected.map(i=><img key={i} src={posts[i]?media(posts[i]):'./amar-salon/'+salonKeys[i]+'.webp'} alt="" loading="lazy" />)}
    </span> : reel ? <img src="./sinodtech-victory-day.jpg" alt="" loading="lazy" /> :
    care || project.illustration==='health-chain-logo' ? <span className={'cover '+(care?'care':'health')}>
      <span className="cover-object"><span className="imprint"><img src={care?probinLogo:healthLogo} alt="" loading="lazy" /></span></span>
    </span> : <span className="word-cover">{project.name}</span>;
  const skills=!!project.technologies.length && <ul className="tools" aria-label="Tools and skills">
    {project.technologies.map(tool=><li key={tool}>{tool}</li>)}
  </ul>;
  return <article className={slide?'flow-card':'project flow-card'} style={projectPaint(project)}>
    <button type="button" className="flow-face" tabIndex={active?0:-1}
      onMouseDown={event=>{if(!active)event.preventDefault()}}
      onClick={standalone||active?openWork:slide?.select} aria-label={(standalone||active?'View project for ':'Show ')+project.name}
      aria-haspopup={!standalone&&active?'dialog':undefined}>
      <span className="flow-art" data-art={framing}>
        {visual}
        {(framing==='poster'||framing==='headline') && <img className="flow-bleed" alt="" loading="lazy" src={image} />}
      </span>
      <span className="flow-open" aria-hidden="true">
        {video ? <svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor"><path d="M5 2v16l13-8z"/></svg> : <Arrow diagonal />}
      </span>
    </button>
    <div className="project-body">
      <h3>{project.name}</h3>
      <div className="flow-meta">
        <span className="flow-number">{String(number).padStart(2,'0')}</span>
        <span className="flow-type">{project.category}</span>
      </div>
      <div className="project-links" inert={!active}>
        {standalone?<a className="project-link work-action" href={href}>View Project <Arrow diagonal /></a>:
          <button type="button" className="project-link work-action" aria-haspopup="dialog" onClick={openWork}>
            View Project <Arrow diagonal />
          </button>}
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
      {skills}
    </dialog>
  </article>;
}

function Work({ projects, salon, removed, labels }: Pick<Portfolio, 'projects'|'salon'|'removed'|'labels'>) {
  const visible=projects.filter(p=>p.visible);
  // The CV links straight to the full gallery. Keep the homepage carousel.
  const [all,setAll]=useState(() =>
    window.location.hash === '#work' && new URLSearchParams(window.location.search).get('view') === 'all'
  );
  const [paused,pause]=useState(false);
  return <section id="work" className="pf-work" aria-labelledby="work-title">
    <div className="pf-width">
      <div className="pf-project-heading">
        <h2 id="work-title">{labels?.work??defaultLabels.work}</h2>
        {visible.length>1 && <div className="pf-controls">
          {!all && <button aria-label={paused?'Play slideshow':'Pause slideshow'} className="pf-pause" onClick={()=>pause(!paused)}>
            <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d={paused?'M4 2v12l10-6z':'M4 2h3v12H4zM9 2h3v12H9z'}/></svg>
          </button>}
          <button className="pf-show" onClick={()=>setAll(!all)} aria-expanded={all}>{all?'Carousel':'View all'} <Arrow diagonal /></button>
        </div>}
      </div>
      {all ? <div className="pf-rail" data-all>
        {visible.map((project,i)=><ProjectCard key={i} number={i+1} project={project} posts={salon} removedPosts={removed.posts}/>)}
      </div> : visible.length>0 && <ProjectFlow count={visible.length} paused={paused}>
        {(index,slide)=><ProjectCard project={visible[index]} number={slide.number} posts={salon} removedPosts={removed.posts} slide={slide}/>}
      </ProjectFlow>}
      {!visible.length && <a href="#contact">Contact me for work samples ↗</a>}
    </div>
  </section>;
}

const preview = window.parent !== window && (offline || new URLSearchParams(location.search).has('preview'));

const query=new URLSearchParams(location.search);
const slug=document.querySelector<HTMLMetaElement>('meta[name="project"]')?.content||query.get('project')||'';
const requestedName=query.get('work')||'';
const projectPage=!offline&&!preview&&!!(slug||requestedName);

function ProjectPage({page,project}:{page:Portfolio;project?:PortfolioProject}){
  const root=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const node=root.current;
    if(!project||!node)return;
    const gallery=workForDisplay(project,page.removed.posts,media);
    window.renderProjectWork(node,gallery,page.salon,media,'./amar-salon/');
    return ()=>node.replaceChildren();
  },[project]);
  const salonIndex=salonPreview(page.removed.posts)[0];
  const cover=project && (project.illustration==='amar-salon' && !manualCover(project) && !project.linkCover?.id && salonIndex!==undefined ?
    (page.salon[salonIndex]?media(page.salon[salonIndex]):'./amar-salon/'+salonKeys[salonIndex]+'.webp') :
    project.illustration==='victory-day'&&!manualCover(project)&&!project.linkCover?.id?'./sinodtech-victory-day.jpg':projectCover(project,media));
  return <main className="case-page">
    <div className="wrap">
      <header><a href="./" className="wordmark">{page.profile.name}<span>.</span></a>
        <a className="case-back" href="./?view=all#work">← All projects</a>
      </header>
      {project?<><section className="case-intro">
        <div><p>{project.category}</p>
        <h1>{project.name}</h1>
        <p>{project.description}</p></div>
        {cover&&<img src={cover} alt=""/>}
      </section>
      <div ref={root}/>
      <footer><a className="case-back" href="./?view=all#work">View all projects →</a></footer>
      </>:<section className="case-intro"><h1>Project unavailable</h1>
        <a className="case-back" href="./?view=all#work">Browse other projects →</a></section>}
    </div>
  </main>;
}

function App() {
  const [page, setPage] = useState<Portfolio>(initial);
  const [ready,setReady]=useState(offline || preview || (!projectPage&&location.hostname!=='forhad-hassan.vercel.app'));
  useEffect(() => {
    if (preview) {
      const receive = (event: MessageEvent) => {
        if ((event.origin === location.origin || (offline && event.origin==='null')) && event.source === window.parent && event.data?.type === 'draft') {
          setPage(event.data.page);
          const target=event.data.section;
          if(typeof target==='string') requestAnimationFrame(()=>{
            document.getElementById(target)?.scrollIntoView({behavior:'instant',block:'start'});
          });
        }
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
    if(!projectPage)window.addEventListener('focus', refresh);
    window.addEventListener('pageshow',restore);
    return () => { controller?.abort();channel?.close();window.removeEventListener('pageshow',restore);window.removeEventListener('focus', refresh); };
  }, []);
  useEffect(() => {
    if(projectPage){
      if(ready)document.title=(resolveProject(page.projects,slug,requestedName)?.name||'Project unavailable')+' | '+page.profile.name;
      return;
    }
    document.title = page.profile.name + ' | ' + page.profile.headline.replace(/\s+/g,' ') + ' Portfolio';
    document.querySelector('meta[name="description"]')?.setAttribute('content', page.profile.intro);
  }, [page,ready]);

  useEffect(() => {
    // Return links from project pages can resolve before React mounts the sections.
    const section = window.location.hash.slice(1);
    if (section) document.getElementById(section)?.scrollIntoView({ behavior: 'instant' });
  }, [ready]);

  if(!ready)return <div className="wrap" style={{paddingBlock:40}} role="status">Loading portfolio…</div>;
  if(projectPage)return <ProjectPage page={page} project={resolveProject(page.projects,slug,requestedName)}/>;
  return <div id="top">
    <a className="skip" href="#intro-title">Skip to content</a>
    <Header page={page} />
    <main>
      <Hero slides={page.slides} labels={page.labels} bio={page.about.bio} removed={page.removed} key={page.film.video+String(page.removed.video)} film={page.film} profile={page.profile} company={page.job.company} preview={preview}>
        <BrandStrip />
        <Career page={page}/>
        <Work labels={page.labels} removed={page.removed} salon={page.salon} projects={page.projects}/>
        <MediaWork page={page}/>
      </Hero>
      <Expertise page={page}/>
      <Education page={page}/>
      <Notes page={page}/>
    </main>
    <Outreach key={page.email} page={page}/>
  </div>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
