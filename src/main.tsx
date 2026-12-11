import { StrictMode, useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { createRoot } from 'react-dom/client';
import portrait from './professional-portrait.jpg';
import probinLogo from './probin-nibash.png';
import healthLogo from './health-chain-logo.png';
import { contacts, projects, type PortfolioProject } from './portfolio';
import './styles.css';

const navigation = [
  ['Experience', '#experience'], ['Projects', '#work'], ['About', '#about'], ['Contact', '#contact'],
] as const;

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <span aria-hidden="true" className={diagonal ? 'arrow diagonal' : 'arrow'}>→</span>;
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
  return <section className="hero wrap" aria-labelledby="intro-title">
    <div className="hero-copy">
      <p className="intro-name"><span aria-hidden="true" />Forhad Hassan</p>
      <h1 id="intro-title"><span className="type-mask"><span>Digital</span></span>{' '}<span className="type-mask"><span>marketing</span></span>{' '}<em className="type-mask"><span>&amp; UI/UX design.</span></em></h1>
      <p className="intro-text">I work in digital marketing at <strong>SinodTech</strong> and study Computer Science and Engineering at United International University.</p>
      <div className="hero-actions"><a className="primary" href="#work">Explore projects <Arrow /></a><a className="text-link" href="./Forhad-Hassan-CV.pdf" download>Download CV <span aria-hidden="true">↓</span></a></div>
    </div>
    <div className="portrait-stage">
      <div className="back-sheet" aria-hidden="true" />
      <figure className="portrait-print">
        <div className="portrait-window"><img src={portrait} alt="Forhad Hassan in a red kurta" width="1254" height="1254" fetchPriority="high" /></div>
        <figcaption><strong>Forhad Hassan</strong><span>Dhaka, Bangladesh</span></figcaption>
      </figure>
    </div>
  </section>;
}

function Experience() {
  return <section id="experience" className="experience" aria-labelledby="experience-title">
    <div className="wrap experience-inner">
      <h2 className="eyebrow" id="experience-title">Work experience</h2>
      <div className="experience-role"><span>Digital Marketing</span><a href="https://www.sinodtech.com/">SinodTech <Arrow diagonal /></a></div>
      <span className="present"><i aria-hidden="true" />Present</span>
    </div>
  </section>;
}

function moveCover(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cover = event.currentTarget;
  const bounds = cover.getBoundingClientRect();
  cover.style.setProperty('--dx', (((event.clientX - bounds.left) / bounds.width - .5) * 14) + 'px');
  cover.style.setProperty('--dy', (((event.clientY - bounds.top) / bounds.height - .5) * 10) + 'px');
}

function ProjectCard({ project }: { project: PortfolioProject }) {
  const care = project.illustration === 'probin-logo';
  return <article className="project reveal">
    <div className={'cover ' + (care ? 'care' : 'health')} aria-hidden="true" onPointerMove={moveCover} onPointerLeave={event => {
      event.currentTarget.style.removeProperty('--dx');
      event.currentTarget.style.removeProperty('--dy');
    }}>
      <div className="cover-pattern" />
      <div className="cover-object"><div className="imprint"><img src={care ? probinLogo : healthLogo} alt="" loading="lazy" /></div></div>
    </div>
    <div className="project-body">
      <p className="eyebrow">{care ? 'Mobile interface design' : 'Healthcare application'}</p>
      <h3>{project.name}</h3>
      <p className="project-description">{project.description}</p>
      <ul className="tools" aria-label="Tools and skills">{project.technologies.map(tool => <li key={tool}>{tool}</li>)}</ul>
      <a className="project-link" href={project.href}>{project.linkText} <Arrow diagonal /></a>
    </div>
  </article>;
}

function Work() {
  return <section className="work section-pad wrap" id="work" aria-labelledby="work-title">
    <div className="section-heading reveal"><h2 id="work-title">Selected <em>projects.</em></h2></div>
    <div className="project-grid">{projects.map(project => <ProjectCard project={project} key={project.name} />)}</div>
  </section>;
}

function About() {
  return <section id="about" className="about section-pad" aria-labelledby="about-title">
    <div className="wrap about-grid">
      <div className="section-heading reveal"><h2 id="about-title">A little <br /><em>about me.</em></h2>
        <p>I’m a final-year CSE student in Dhaka. I’m interested in landing page design, campaign visuals and how people use websites.</p>
      </div>
      <div className="about-details">
        <div className="detail-row reveal"><h3>Education</h3><div><p>B.Sc. in Computer Science and Engineering</p><a href="https://www.uiu.ac.bd/">United International University <Arrow diagonal /></a><small>Final year</small></div></div>
        <div className="detail-row reveal"><h3>Training</h3><div><p>UI/UX Design</p><span>CDIP, United International University</span><small>Four-month course completed</small></div></div>
        <div className="detail-row reveal"><h3>Skills</h3><div><p>Figma, wireframing and prototyping</p><span>HTML, CSS, JavaScript, TypeScript, React and Tailwind CSS</span></div></div>
      </div>
    </div>
  </section>;
}

function Contact() {
  const [email, ...channels] = contacts;
  return <footer className="contact" id="contact">
    <div className="wrap">
      <div className="contact-main reveal">
        <div className="section-heading"><h2>Get in <em>touch.</em></h2>
          <a className="email" href={email.href}>{email.href.slice('mailto:'.length)} <Arrow diagonal /></a>
        </div>
        <ul aria-label="Other contact options">{channels.map(({ label, href }) => <li key={href}><a href={href}>{label} <Arrow diagonal /></a></li>)}</ul>
      </div>
      <div className="footer-line"><span>Forhad Hassan</span><a href="#top">Back to top ↑</a></div>
    </div>
  </footer>;
}

function App() {
  const site = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!site.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (isIntersecting) {
          target.classList.add('arrived');
          observer.unobserve(target);
        }
      }
    }, { threshold: .07 });
    site.current.querySelectorAll('.reveal').forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, []);
  return <div id="top" ref={site}>
    <a className="skip" href="#intro-title">Skip to content</a>
    <Header /><main><Hero /><Experience /><Work /><About /></main><Contact />
  </div>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
