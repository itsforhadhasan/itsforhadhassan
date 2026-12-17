import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import portrait from './professional-portrait.jpg';
import probinLogo from './probin-nibash.png';
import healthLogo from './health-chain-logo.png';
import { contacts, projects, skillGroups, type PortfolioProject } from './portfolio';
import './styles.css';

const navigation = [
  ['Video intro', './intro/'],
  ['Experience', '#experience'], ['Projects', '#work'], ['About', '#about'], ['Contact', '#contact'],
] as const;

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <svg aria-hidden="true" className={diagonal ? 'arrow diagonal' : 'arrow'} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>;
}

function Header() {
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
      <a href="#top" className="wordmark" aria-label="Forhad Hassan, back to top" onClick={() => setOpen(false)}>forhad<span>.</span></a>
      <button type="button" className="menu-toggle" aria-controls="navigation" aria-expanded={open} ref={toggle} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'} <span aria-hidden="true">{open ? '×' : '+'}</span></button>
      <nav id="navigation" aria-label="Main navigation" data-open={open}>
        {navigation.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}{href === '#contact' && <Arrow diagonal />}</a>)}
      </nav>
    </div>
  </header>;
}

function Hero() {
  const player = useRef<HTMLVideoElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  function playIntro() {
    if (!dialog.current?.showModal || !player.current) {
      window.location.assign('./intro/');
      return;
    }
    dialog.current.showModal();
    void player.current.play().catch(() => player.current?.focus());
  }
  return <section className="hero wrap" aria-labelledby="intro-title">
    <div className="hero-copy">
      <p className="intro-name"><span aria-hidden="true" />Forhad Hassan</p>
      <h1 id="intro-title">Digital marketing<br />&amp; branding</h1>
      <p className="intro-text">I work in digital marketing at <strong>SinodTech</strong> and am a final-year Computer Science and Engineering student at United International University.</p>
      <div className="hero-actions">
        <button className="primary watch-intro" type="button" onClick={playIntro} aria-haspopup="dialog">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1L15 8 3 15Z"/></svg>
          Watch intro <span>1:15</span>
        </button>
        <a className="text-link" href="./Forhad-Hassan-CV.pdf" download>Download CV <span aria-hidden="true">↓</span></a>
        <a className="browse-work" href="#work">Explore projects <Arrow /></a>
      </div>
    </div>
    <div className="portrait-stage">
      <figure className="portrait-print">
        <button className="portrait-window" type="button" onClick={playIntro} aria-label="Play Forhad Hassan’s video introduction" aria-haspopup="dialog">
          <img src={portrait} alt="Forhad Hassan in a red kurta" width="1254" height="1254" fetchPriority="high" />
          <span className="portrait-play" aria-hidden="true"><svg width="23" height="23" viewBox="0 0 24 24"><path fill="currentColor" d="M6 2L23 12 6 22Z"/></svg></span>
        </button>
        <figcaption><strong>Forhad Hassan</strong><span>Dhaka, Bangladesh</span></figcaption>
      </figure>
    </div>
    <dialog ref={dialog} className="intro-modal" aria-label="Video introduction" onClose={() => player.current?.pause()} onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className="intro-toolbar">
        <a href="./intro/">Forhad Hassan · Video introduction <Arrow diagonal /></a>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Close video">×</button>
      </div>
      <video ref={player} poster="./intro-cover.jpg" src="./forhad-intro.mp4" preload="none" controls playsInline aria-label="Forhad Hassan, digital marketing and software development">
        <track kind="captions" label="English" srcLang="en" src="./intro.vtt" />
      </video>
      <p>AI narration by ElevenLabs</p>
    </dialog>
  </section>;
}

function Experience() {
  return <section id="experience" className="experience" aria-labelledby="experience-title">
    <div className="wrap experience-inner">
      <h2 className="eyebrow" id="experience-title">Work experience</h2>
      <div className="experience-details">
        <div className="experience-role"><span>Digital Marketing</span><a href="https://www.sinodtech.com/">SinodTech <Arrow diagonal /></a></div>
        <ul className="experience-responsibilities">
          <li>Product and service management</li>
          <li>Digital marketing</li>
          <li>Sales and client relationship management</li>
          <li>Business brand development</li>
        </ul>
      </div>
      <span className="present">Nov 2026 – Present<br />Gulshan, Dhaka, Bangladesh</span>
    </div>
  </section>;
}

function ProjectCard({ project }: { project: PortfolioProject }) {
  const care = project.illustration === 'probin-logo';
  const reel = project.illustration === 'victory-day';
  return <article className={reel ? 'project reel' : 'project'}>
    {reel ? <a className="reel-cover" href={project.href} aria-label="Watch SinodTech’s Victory Day reel on Facebook">
      <img src="./sinodtech-victory-day.jpg" alt="" loading="lazy" width="1672" height="941" />
    </a> : <div className={'cover ' + (care ? 'care' : 'health')} aria-hidden="true">
      <div className="cover-object"><div className="imprint"><img src={care ? probinLogo : healthLogo} alt="" loading="lazy" /></div></div>
    </div>}
    <div className="project-body">
      <p className="eyebrow">{project.category}</p>
      <h3>{project.name}</h3>
      <p className="project-description">{project.description}</p>
      <ul className="tools" aria-label="Tools and skills">{project.technologies.map(tool => <li key={tool}>{tool}</li>)}</ul>
      <div className="project-links">
        <a className="project-link" href={project.href}>{project.linkText} <Arrow diagonal /></a>
        {reel && <a className="text-link" href="./victory-day/">Project details</a>}
      </div>
    </div>
  </article>;
}

function Work() {
  return <section className="work section-pad wrap" id="work" aria-labelledby="work-title">
    <div className="section-heading"><h2 id="work-title">Selected projects</h2></div>
    <div className="project-grid">{projects.map(project => <ProjectCard project={project} key={project.name} />)}</div>
  </section>;
}

function About() {
  return <section id="about" className="about section-pad" aria-labelledby="about-title">
    <div className="wrap about-grid">
      <div className="section-heading"><h2 id="about-title">About me</h2>
        <p>I work at SinodTech and study Computer Science and Engineering at United International University. My interests include search visibility, paid campaigns, and how landing page design influences the way people use websites.</p>
        <p>My project work includes designing 30+ mobile screens in Figma for Probin Nibash and building Health Chain, a JavaFX healthcare portal.</p>
      </div>
      <div className="about-details">
        <div className="detail-row"><h3>Education</h3><div><p>B.Sc. in Computer Science and Engineering</p><a href="https://www.uiu.ac.bd/">United International University <Arrow diagonal /></a><small>Final year</small></div></div>
        <div className="detail-row"><h3>Training</h3><div><p>UI/UX Design</p><span>CDIP, United International University</span><small>Four-month course completed</small></div></div>
        <div className="detail-row"><h3>Open to work</h3><div><p>Digital Marketing, SEO, Paid Media, and Software Engineering</p><span>On-site or hybrid in Dhaka, Bangladesh. Open to remote roles based in Bangladesh.</span></div></div>
        <div className="detail-row"><h3>Skills</h3><div>
          <dl className="skill-groups">{skillGroups.map(({ name, skills }) => <div key={name}><dt>{name}</dt><dd>{skills}</dd></div>)}</dl>
        </div></div>
        <div className="detail-row"><h3>Languages</h3><div><p>Bangla and English</p></div></div>
      </div>
    </div>
  </section>;
}

function Contact() {
  const [email, ...channels] = contacts;
  return <footer className="contact" id="contact">
    <div className="wrap">
      <div className="contact-main">
        <div className="section-heading"><h2>Get in touch</h2>
          <a className="email" href={email.href}>{email.href.slice('mailto:'.length)} <Arrow diagonal /></a>
        </div>
        <ul aria-label="Other contact options">{channels.map(({ label, href }) => <li key={href}><a href={href}>{label} <Arrow diagonal /></a></li>)}</ul>
      </div>
      <div className="footer-line"><span>Forhad Hassan</span><a href="#top">Back to top ↑</a></div>
    </div>
  </footer>;
}

function App() {
  useEffect(() => {
    // Return links from project pages can resolve before React mounts the sections.
    const section = window.location.hash.slice(1);
    if (section) document.getElementById(section)?.scrollIntoView({ behavior: 'instant' });
  }, []);

  return <div id="top">
    <a className="skip" href="#intro-title">Skip to content</a>
    <Header /><main><Hero /><Experience /><Work /><About /></main><Contact />
  </div>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
