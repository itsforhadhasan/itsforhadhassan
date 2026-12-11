import { StrictMode, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import portrait from './professional-portrait.jpg?inline';
import probinLogo from './probin-nibash.png?inline';
import healthChainLogo from './health-chain-logo.png?inline';
import { contacts, projects, type PortfolioProject } from './portfolio';
import './styles.css';

const wrap = 'mx-auto w-[calc(100%-36px)] min-[601px]:w-[calc(100%-56px)] min-[861px]:w-[calc(100%-96px)] max-w-[1160px]';
const section = 'border-t border-line py-12 min-[601px]:pt-16 min-[601px]:pb-[76px]';
const button = 'action-link inline-flex min-h-[46px] items-center justify-center rounded-md border px-4 py-2.5 text-sm font-bold no-underline';

function Header() {
  return (
    <header className="border-b border-line">
      <div className={`${wrap} flex min-h-16 items-center justify-between gap-3 min-[601px]:min-h-[76px]`}>
        <a className="whitespace-nowrap text-[1rem] font-extrabold tracking-tight text-ink" href="#top">Forhad Hassan<span className="text-accent">.</span></a>
        <nav aria-label="Main navigation" className="flex gap-[clamp(.875rem,3vw,2.25rem)] text-sm text-muted">
          <a className="hover:text-accent" href="#work">Work</a>
          <a className="hover:text-accent" href="#about">About</a>
          <a className="hover:text-accent" href="#contact">Contact</a>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section aria-labelledby="intro-title" className={`${wrap} grid items-center gap-8 py-12 min-[601px]:grid-cols-[1.1fr_.9fr] min-[601px]:py-16 min-[861px]:gap-[clamp(2rem,6vw,6rem)] min-[861px]:pt-[86px] min-[861px]:pb-[94px]`}>
      <div className="hero-copy">
        <p className="kicker">Digital Marketing</p>
        <h1 id="intro-title" className="mt-[18px] mb-6 font-display text-[clamp(4rem,9.7vw,9rem)] leading-[.82] tracking-[-.075em]">Forhad <em className="block font-normal text-lavender">Hassan.</em></h1>
        <p className="max-w-[46ch] text-lg leading-relaxed text-muted">I work in Digital Marketing at SinodTech. I’m also a final-year B.Sc. student in Computer Science and Engineering at United International University.</p>
        <div className="mt-[30px] flex flex-wrap gap-3">
          <a className={`${button} border-transparent bg-accent text-[#161b0a] hover:bg-[#eaffbc]`} href="#work">View my work</a>
          <a className={`${button} border-[#655674] hover:border-lavender`} href="./Forhad-Hassan-CV.pdf" download>Download CV</a>
        </div>
      </div>
      <figure className="hero-art min-w-0 rounded-2xl border border-[#394653] bg-[#202832] p-2.5 shadow-[0_24px_48px_#0a080f66] min-[601px]:p-3">
        <img className="block aspect-[1.08] w-full rounded-[10px] object-cover object-[center_37%] min-[601px]:aspect-[1/1.04]" src={portrait} alt="Portrait of Forhad Hassan" fetchPriority="high" />
      </figure>
    </section>
  );
}

function ProjectCard({ project }: { project: PortfolioProject }) {
  const isHealthChain = project.illustration === 'health-chain-logo';
  return (
    <article className="project-card overflow-hidden rounded-xl border border-line bg-panel">
      {isHealthChain ? (
        <div className="grid h-44 place-items-center bg-linear-to-br from-[#0f766e] to-[#15803d]" aria-hidden="true">
          <div className="grid h-36 w-44 place-items-center rounded-[24px] border border-white/80 bg-white shadow-[0_12px_28px_#042f2e66]">
            <img className="h-[120px] w-36 object-contain" src={healthChainLogo} alt="" width="537" height="507" />
          </div>
        </div>
      ) : (
        <div className="grid h-44 place-items-center bg-[#F97316]" aria-hidden="true">
          <div className="grid size-32 place-items-center rounded-full border-2 border-white/85 bg-[#fff7ed] shadow-[0_12px_28px_#7c2d1252]">
            <img className="size-28 -translate-x-1 -translate-y-1 object-contain" src={probinLogo} alt="" width="154" height="148" />
          </div>
        </div>
      )}
      <div className="p-5">
        <h3 className="mb-2 text-xl font-bold tracking-tight">{project.name}</h3>
        <p className="leading-relaxed text-muted">{project.description}</p>
        <ul aria-label="Tools and skills" className="mt-4 mb-4 flex flex-wrap gap-2">
          {project.technologies.map((technology) => <li key={technology} className="rounded border border-[#57486a] px-2 py-1 font-mono text-sm text-lavender">{technology}</li>)}
        </ul>
        <a className={`font-bold underline underline-offset-4 ${isHealthChain ? 'text-[#5eead4]' : 'text-[#F97316]'}`} href={project.href}>{project.linkText}</a>
      </div>
    </article>
  );
}

function Work() {
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!grid.current || !('IntersectionObserver' in window)) return;

    const cards = grid.current.querySelectorAll('article');
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('project-arrived');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12 });

    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  return (
    <section id="work" className={section} aria-labelledby="work-title">
      <div className={wrap}>
        <div className="mb-9 flex flex-col gap-4 min-[601px]:flex-row min-[601px]:items-end min-[601px]:justify-between min-[601px]:gap-8">
          <h2 id="work-title" className="section-title">Selected work</h2>
          <p className="max-w-[46ch] text-lg leading-relaxed text-muted">Two healthcare projects that show my work in mobile interface design and application development.</p>
        </div>
        <div ref={grid} className="grid items-start gap-[18px] min-[601px]:grid-cols-2">
          {projects.map((project) => <ProjectCard key={project.name} project={project} />)}
        </div>
      </div>
    </section>
  );
}

function About() {
  return (
    <div id="about">
      <p className="kicker mb-3">About me</p>
      <h2 className="section-title mb-[18px]">Education &amp; skills</h2>
      <p className="leading-relaxed text-muted">I completed UI/UX design training through CDIP at United International University.</p>
      <ul className="mt-[18px] grid gap-3 leading-relaxed text-muted [&_strong]:text-ink [&_a]:underline [&_a]:underline-offset-3">
        <li><strong>B.Sc. in Computer Science and Engineering</strong><br /><a href="https://www.uiu.ac.bd/">United International University</a> · Final year</li>
        <li><strong>UI/UX Design Course</strong><br />CDIP, United International University · Four months</li>
        <li><strong>Design</strong><br />Figma, wireframing, prototyping, responsive design</li>
        <li><strong>Front end</strong><br />HTML, CSS, JavaScript, TypeScript, React, Tailwind CSS</li>
      </ul>
    </div>
  );
}

function Experience() {
  return (
    <section id="experience" aria-labelledby="experience-title" className="border-t border-line py-10 min-[601px]:py-12">
      <div className={`${wrap} grid gap-5 min-[601px]:grid-cols-[.85fr_1.15fr] min-[601px]:items-center`}>
        <h2 id="experience-title" className="section-title">Work experience</h2>
        <article className="rounded-xl border border-line bg-panel p-5 min-[601px]:px-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="text-xl font-bold">Digital Marketing</h3>
            <p className="text-sm text-muted">Present</p>
          </div>
          <a className="mt-1 inline-block text-lavender underline underline-offset-3 hover:text-accent" href="https://www.sinodtech.com/">SinodTech</a>
        </article>
      </div>
    </section>
  );
}

function Contact() {
  return (
    <div id="contact" className="rounded-xl border border-line bg-panel p-[clamp(22px,4vw,40px)]">
      <h2 className="font-display text-[clamp(2.2rem,4.1vw,3.5rem)] leading-none tracking-[-.055em]">Get in touch</h2>
      <ul className="mt-[18px] grid gap-3 text-lavender">
        {contacts.map(({ label, href }) => <li key={href}><a className="underline underline-offset-3 hover:text-accent" href={href}>{label}</a></li>)}
      </ul>
    </div>
  );
}

function App() {
  return (
    <div id="top">
      <Header />
      <main>
        <Hero />
        <Experience />
        <Work />
        <section aria-label="About and contact" className={section}>
          <div className={`${wrap} grid items-start gap-[clamp(2rem,7vw,6rem)] min-[601px]:grid-cols-[1fr_.8fr]`}>
            <About />
            <Contact />
          </div>
        </section>
      </main>
      <footer className="border-t border-line text-sm text-muted">
        <div className={`${wrap} flex min-h-16 items-center justify-between gap-3 min-[601px]:min-h-[76px]`}>
          <p>Forhad Hassan</p><a className="hover:text-accent" href="#top">Back to top</a>
        </div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
