import {useEffect, useRef, useState} from 'react';
import {lines,media,type Portfolio} from './portfolio';
import portrait from './professional-portrait.jpg';

type Props={page:Portfolio};
const safe=(href:string)=>/^(https:\/\/|tel:)/i.test(href)?href:undefined;
const two=(n:number)=>String(n).padStart(2,'0');
const initialOf=(s:string)=>s.split(/\s+/).map(w=>w[0]).join('').slice(0,4).toUpperCase();
function Tags({items,id}:{items:string[];id?:string}){
  return <div id={id} className="pf-tags">{items.filter(Boolean).map((x,i)=><span key={i}>{x}</span>)}</div>;
}
function Avatar({page}:Props){
  return page.removed.photo?null:<img loading="lazy" className="pf-avatar" src={page.profile.photo?media(page.profile.photo):portrait} alt={page.profile.name}/>;
}

export function usePageMotion(nav:readonly (readonly [string,string])[]){
  const [active,setActive]=useState('');
  useEffect(()=>{
    const sections=nav.map(([,hash])=>document.getElementById(hash.slice(1)));
    const bar=document.querySelector('.site-header');
    const update=()=>{
      bar?.classList.toggle('pf-stuck',window.scrollY>36);
      let next='';
      for(const el of sections) if(el && el.getBoundingClientRect().top<=140)next='#'+el.id;
      setActive(next);
    };
    update();
    window.addEventListener('scroll',update,{passive:true});
    const watcher=new IntersectionObserver(entries=>entries.forEach(e=>{
      if(e.isIntersecting){e.target.classList.add('pf-visible');watcher.unobserve(e.target);}
    }),{rootMargin:'0px 0px 40px'});
    document.querySelectorAll('.pf-reveal').forEach(el=>watcher.observe(el));
    return ()=>{watcher.disconnect(); window.removeEventListener('scroll',update);};
  },[nav]);
  return active;
}

export function Career({page}:Props){
  const {job,contacts,profile}=page;
  const linkedin=contacts.find(c=>c.label.toLowerCase()==='linkedin'&&safe(c.href));
  return <div className="pf-dots">
    {linkedin && <div className="pf-linkedin pf-reveal">
      <small className="pf-mono">Professional network</small>
      <a href={linkedin.href} target="_blank" rel="noreferrer"><b>Linked<span>in</span></b>
        <span>{profile.name}<small>Connect on LinkedIn</small></span><i>↗</i>
      </a>
    </div>}
    <section id="experience" className="pf-width pf-section">
      <div className="pf-heading"><h2>Work <span>experience</span></h2><p>{profile.headline.replace(/\s+/g,' ')}</p></div>
      <div className="pf-track">
        <article className="pf-record pf-reveal">
          <div className="pf-marker">{initialOf(job.company)}</div>
          <div className="pf-data"><b>{/present|current/i.test(job.period)?'Current position':'Experience'}</b><span>{job.period} · {job.location}</span></div>
          <h3>{job.role}</h3>
          <a className="pf-org" href={safe(job.url)} target="_blank" rel="noreferrer">{job.company}{safe(job.url)?' ↗':''}</a>
          <div className="pf-duty"><strong className="pf-mono">Key responsibilities</strong>
            <ul>{lines(job.responsibilities).map((d,i)=><li key={i}>{d}</li>)}</ul>
          </div>
          <div className="pf-stack"><small className="pf-mono">Areas of work</small><Tags items={['SEO','Meta Ads','Google Ads','Content','Client relations']}/></div>
        </article>
      </div>
    </section>
  </div>;
}

const campaigns=[
  {platform:'Google Ads',intro:'I match search terms to the offer, write ads and check what visitors do after they click.',
   tasks:[
    ['Search','Keyword research','I group searches by what people want to do, then exclude terms that would bring the wrong audience.'],
    ['Search','Ad copy','I write headlines around a specific service and make sure the landing page answers the same question.'],
    ['Tracking','Conversion tracking','I use Google tags to check actions such as form submissions and calls.'],
    ['Reporting','Campaign reviews','I review search terms, clicks and enquiries to decide where to adjust the campaign.']]},
  {platform:'Meta Ads',intro:'I choose who sees each ad, write the message and review the enquiries it brings in.',
   tasks:[
    ['Creative','Social ads','I turn one product benefit into a visual, a short caption and a clear next step.'],
    ['Creative','Ad copy','I write different headlines for the same offer and compare which ones bring in more enquiries.'],
    ['Tracking','Meta Pixel','I set up the pixel and check whether it records the actions that matter on the website.'],
    ['Reporting','Lead follow-up','I compare messages with sales conversations to see which offers attract the right clients.']]}
];
// Match by group name so reordering groups in the editor also reorders the cards.
const skillExamples:Record<string,{icon:number;title:string;description:string;tags:string[]}>={
  'digital marketing & branding':{
    icon:0, title:'Digital marketing',
    description:'I use SEO to help customers find a business online. I also write and run ads on Google and Meta.',
    tags:['SEO','Google Ads','Meta Ads']
  },
  'ai, web & deployment':{
    icon:1, title:'Web development',
    description:'I build and deploy websites, connect them to databases and use AI to help write and test code.',
    tags:['React','TypeScript','SQL']
  },
  'design':{
    icon:2, title:'UI/UX design',
    description:'I map out each step a user takes. For Probin Nibash, I designed screens for resident records and donations.',
    tags:['Figma','Wireframing','Prototyping']
  },
  'sales & research':{
    icon:3, title:'Business development',
    description:'I research potential clients, learn what they need and help them choose the right products and services.',
    tags:['B2B sales','Market research']
  }
};

function CoreSkills({skillGroups}:Pick<Portfolio,'skillGroups'>){
  const [expanded,setExpanded]=useState<string|null>(null);
  const groups=skillGroups.map(g=>({...g,items:splitSkills(g.skills)})).filter(g=>g.items.length);
  if(!groups.length)return null;
  return <section id="creative" className="pf-section pf-white" aria-labelledby="skills-title">
    <div className="pf-width">
      <div className="pf-heading"><small className="pf-mono">What I do</small><h2 id="skills-title">Core skills</h2></div>
      <div className="pf-studio">{groups.map(({name,items},i)=>{
        const groupName=name.trim().toLowerCase();
        const example=Object.hasOwn(skillExamples,groupName)?skillExamples[groupName]:undefined;
        const tags=example?.tags.filter(t=>items.some(item=>item.toLowerCase()===t.toLowerCase()))??[];
        const showExample=example && tags.length===example.tags.length;
        const preview=showExample?tags:items.slice(0,5);
        const open=expanded===name;
        const count=items.length+(items.length===1?' skill':' skills');
        return <article key={i} className="pf-reveal">
          <div className="pf-skill-head">
            <i><SkillArt index={example?.icon??i}/></i>
            {items.length>preview.length?
              <button className="pf-mono" aria-label={(open?'Show fewer skills for ':'Show all skills for ')+name}
                aria-expanded={open} aria-controls={'core-skills-'+i} onClick={()=>setExpanded(open?null:name)}>
                {count} <span aria-hidden="true">{open?'−':'+'}</span>
              </button>:<small className="pf-mono">{count}</small>}
          </div>
          <h3>{showExample?example.title:name}</h3>
          {showExample && <p>{example.description}</p>}
          <Tags id={'core-skills-'+i} items={open?items:preview}/>
        </article>;
      })}</div>
    </div>
  </section>;
}

export function MediaWork({skillGroups}:Pick<Portfolio,'skillGroups'>){
  const [index,select]=useState(0);
  const [filter,setFilter]=useState('All');
  const campaign=campaigns[index];
  return <>
    <section className="pf-dots pf-section" id="performance">
      <div className="pf-width">
        <div className="pf-heading">
          <div className="pf-buttons">{campaigns.map((c,i)=><button key={c.platform} aria-pressed={i===index} onClick={()=>{select(i);setFilter('All')}}>{c.platform}</button>)}</div>
          <h2>Paid media & growth</h2><p>{campaign.intro}</p>
        </div>
        <div className="pf-bar">
          <h3>{campaign.platform} workflow</h3>
          <div className="pf-buttons">{['All',...new Set(campaign.tasks.map(t=>t[0]))].map(t=>
            <button key={t} aria-pressed={filter===t} onClick={()=>setFilter(t)}>{t}</button>)}</div>
        </div>
        <div className="pf-campaigns" aria-live="polite">
          {campaign.tasks.filter(([type])=>filter==='All'||type===filter).map(([type,name,body])=>
            <article key={name}><small className="pf-mono">{type}</small><h3>{name}</h3><p>{body}</p>
            <a href="#contact">Discuss a campaign ↗</a></article>)}
        </div>
      </div>
    </section>
    <CoreSkills skillGroups={skillGroups}/>
  </>;
}

function splitSkills(text:string){
  return text.replace(/\.$/,'').split(/,\s*|\n/).map(x=>x.trim().replace(/^and /i,'')).filter(Boolean);
}
function SkillArt({index}:{index:number}){
  const art=[
    <g><rect x="33" y="64" width="254" height="175" rx="15"/><path d="M33 98H287M53 81h1m12 0h1m12 0h1M61 124h95M61 145h63M61 183h43"/><circle cx="192" cy="175" r="43"/><path d="m223 206 43 43"/></g>,
    <g><rect x="24" y="61" width="272" height="191" rx="20"/><path d="M24 100h272M46 80h1m16 0h1m16 0h1M116 141l-35 31 35 30m85-61 35 31-35 30m-56 14 29-88"/></g>,
    <g><rect x="77" y="46" width="166" height="216" rx="11"/><circle cx="124" cy="103" r="26"/><path d="M104 166h113m-113 24h87m-87 24h42"/><path d="M186 110l87 29-38 18-16 38Z" fill="#181a2a"/></g>,
    <g><circle cx="160" cy="111" r="40"/><path d="M89 238v-26c0-61 142-61 142 0v26M86 84a32 32 0 0 0 0 64m148-64a32 32 0 0 1 0 64M36 225v-21q0-32 45-35m203 56v-21q0-32-45-35"/></g>
  ];
  return <svg viewBox="0 0 320 300" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">{art[index%art.length]}</svg>;
}

export function Expertise({page}:Props){
  const [group,choose]=useState(-1);
  const [query,search]=useState('');
  const [position,go]=useState(0);
  const [grid,showGrid]=useState(false);
  const info=useRef<HTMLDialogElement>(null);
  const groups=page.skillGroups.map(g=>({...g,items:splitSkills(g.skills)}));
  const all=groups.flatMap((g,i)=>g.items.map((label,j)=>({label,i,j,group:g})));
  const matches=all.filter(t=>(group===-1||group===t.i)&&(t.label+' '+t.group.name).toLowerCase().includes(query.trim().toLowerCase()));
  const cursor=Math.min(position,Math.max(0,matches.length-1));
  const item=matches[cursor];
  const related=item?.group.items.filter(t=>t!==item.label).slice(0,4)??[];
  const move=(n:number)=>go((cursor+n+matches.length)%matches.length);
  return <section className="pf-section pf-grid" id="knowledge">
    <div className="pf-width">
      <div className="pf-heading"><h2>Highlighted <span>knowledge</span></h2></div>
      <div className="pf-bar">
        <div className="pf-buttons">{['All',...groups.map(g=>g.name)].map((name,i)=>
          <button key={i} aria-pressed={group===i-1} onClick={()=>{choose(i-1);go(0)}}>{name} <small>{i?groups[i-1].items.length:all.length}</small></button>)}</div>
        <div className="pf-views"><input type="search" aria-label="Search skills" placeholder="Search skills" value={query} onChange={e=>{search(e.target.value);go(0)}}/>
          <button onClick={()=>showGrid(!grid)}>{grid?'Stack view':'Grid view'}</button></div>
      </div>
      {!item?<div className="pf-empty">No skills found. <button onClick={()=>{search('');choose(-1);go(0)}}>Clear filters</button></div>:
       grid?<div className="pf-list">{matches.map((entry,n)=>
        <button key={n} onClick={()=>{go(n);showGrid(false);document.getElementById('knowledge')?.scrollIntoView()}}>
          <small className="pf-mono">{two(n+1)} / {entry.group.name}</small>{entry.label} ↗</button>)}</div>:
       <div className="pf-deck" onKeyDown={e=>{if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1)}}>
        <div className="pf-skill-name" aria-live="polite"><b>{two(cursor+1)}</b><h3>{item.label}</h3><p>{item.group.name}</p></div>
        <div className="pf-stack-area">
          <button key={item.i+'-'+item.j} className="pf-feature" data-index={item.i%4} onClick={()=>info.current?.showModal()}>
            <small className="pf-mono">{item.group.name}</small><SkillArt index={item.i}/>
            <b>{item.label}</b><span>Inspect ↗</span>
          </button>
          <div className="pf-controls"><button aria-label="Previous skill" onClick={()=>move(-1)}>←</button>
            <span className="pf-mono">{two(cursor+1)} / {two(matches.length)}</span>
            <button aria-label="Next skill" onClick={()=>move(1)}>→</button></div>
        </div>
        <div className="pf-related"><small className="pf-mono">Related skills</small>
          {related.map((t,k)=><button key={k} onClick={()=>{search('');go(all.filter(e=>group===-1||group===e.i).findIndex(e=>e.label===t&&e.i===item.i))}}>{t} ↗</button>)}
          <a href="#work">View my projects ↗</a></div>
        <dialog className="library-dialog project-details" ref={info} aria-label={item.label}>
          <div className="library-head"><strong>{item.group.name}</strong><button onClick={()=>info.current?.close()}>Close ×</button></div>
          <h3>{item.label}</h3><p>{item.group.skills}</p>
          <a className="pf-dark" href="#work" onClick={()=>info.current?.close()}>View projects ↗</a>
        </dialog>
      </div>}
    </div>
  </section>;
}

export function Education({page:{about:a,projects}}:Props){
  const selected=projects.filter(p=>p.visible && ['probin-logo','health-chain-logo'].includes(p.illustration));
  return <section id="education" className="pf-section pf-dots">
    <div className="pf-width">
      <div className="pf-heading"><h2>Education <span>& training</span></h2></div>
      <div className="pf-track">
        <article className="pf-record pf-reveal">
          <div className="pf-marker">{initialOf(a.university)}</div>
          <div className="pf-data"><b>{a.year}</b><span>Undergraduate degree</span></div>
          <h3><a href={safe(a.url)} target="_blank" rel="noreferrer">{a.university} {safe(a.url)&&'↗'}</a></h3>
          <strong className="pf-org">{a.degree}</strong>
          {selected.length>0 && <div className="pf-study">{selected.map((p,i)=>
            <a key={i} className="pf-duty" href="#work"><b>{p.name} ↗</b><p>{p.category}</p><Tags items={p.technologies}/></a>)}</div>}
        </article>
        {(a.course||a.provider)&&<article className="pf-record pf-reveal">
          <div className="pf-marker">{initialOf(a.provider)}</div>
          <div className="pf-data"><b>Training</b><span>{a.duration}</span></div>
          <h3>{a.course}</h3><strong className="pf-org">{a.provider}</strong>
        </article>}
      </div>
    </div>
  </section>;
}

const notes=[
  ['Digital marketing & branding','Make your brand easier to find','I turn customer questions into content for your brand. I use SEO, AEO and GEO to help people find it on Google and in AI answers.'],
  ['Computer Science & Engineering','Software development','I build desktop apps in Java. I use JavaFX to design the interface and MySQL to store and retrieve data.'],
  ['Paid media','Follow the click','I write ad copy, run Google and Meta ads and track which campaigns bring in enquiries.'],
  ['Web development & AI','From design to launch','I design interfaces in Figma, build websites with React and TypeScript, and deploy them. I use AI to help write and test code.'],
  ['Business development','Stay in touch after the sale','I manage B2B sales and client relationships. I bring client feedback into decisions about products and services.']
];
export function Notes({page}:Props){
  return <section className="pf-section pf-paper" id="approach">
    <div className="pf-width">
      <div className="pf-heading"><small className="pf-mono">How I work</small><h2>Why hire me</h2></div>
      <div className="pf-board">
        {notes.map(([topic,name,body],i)=><article className="pf-note pf-reveal" key={topic}>
          <div><em>{two(i+1)}</em><small className="pf-mono">{topic}</small></div>
          <h3>{name}</h3><p>{body}</p>
        </article>)}
        <div className="pf-sign"><Avatar page={page}/><strong>{page.profile.name}</strong>
          <p>{page.about.languages}</p><a href="#contact">Get in touch ↗</a></div>
      </div>
    </div>
  </section>;
}

export function Outreach({page}:Props){
  const {contacts,email,profile,about}=page;
  const github=contacts.find(c=>c.label.toLowerCase()==='github');
  const [draft,setDraft]=useState(false);
  const [copied,confirmCopy]=useState(false);
  return <>
    <section className="pf-dots pf-section" id="contact">
      <div className="pf-width pf-contact">
        <div className="pf-heading">
          <h2>Let’s work <span>together.</span></h2>
          <p>{about.availability}</p>
          <a className="pf-method" href={'mailto:'+email}><small className="pf-mono">Direct email</small>{email} ↗</a>
          <div className="pf-method"><small className="pf-mono">Open to roles in</small>{about.roles}</div>
          <div className="pf-links">{contacts.map((c,i)=><a key={i} href={safe(c.href)}>{c.label} ↗</a>)}</div>
        </div>
        <form className="pf-form" onChange={()=>setDraft(false)} onSubmit={e=>{
          e.preventDefault();
          const data=new FormData(e.currentTarget);
          const phone=data.get('phone');
          const body=data.get('message')+'\n\n'+data.get('name')+'\n'+data.get('reply')+(phone?'\nWhatsApp: '+phone:'');
          setDraft(true);
          location.href='mailto:'+email+'?subject='+encodeURIComponent('Portfolio enquiry from '+data.get('name'))+'&body='+encodeURIComponent(body);
        }}>
          <h3>Get in touch <span>↗</span></h3>
          <label>Full name *<input required name="name" autoComplete="name" maxLength={100} placeholder="Your name"/></label>
          <label>Email address *<input required type="email" name="reply" autoComplete="email" maxLength={180} placeholder="you@example.com"/></label>
          <label>WhatsApp number (optional)<input name="phone" type="tel" autoComplete="tel" maxLength={30} placeholder="+880"/></label>
          <label>Message *<textarea required name="message" rows={4} maxLength={800} placeholder="Tell me about your project."/></label>
          <button className="pf-dark" type="submit">Open email draft ↗</button>
          <small role="status">{draft?'If no app opened, email me at '+email+'.':'Review and send the message in your email app.'}</small>
        </form>
      </div>
    </section>
    <footer className="pf-grid pf-bottom">
      <div className="pf-width">
        <div className="pf-git">
          <div><a href="https://github.com/itsforhadhasan/itsforhadhassan" target="_blank" rel="noreferrer">⑂ Portfolio source ↗</a>
            <button onClick={async()=>{try {await navigator.clipboard.writeText(email);confirmCopy(true)}catch{window.prompt('Copy my email address',email)}}}>{copied?'Email copied ✓':'Copy email'}</button></div>
          <div><Avatar page={page}/><div><small>› git log --author</small><h2>{profile.name}</h2><p>{profile.headline}</p></div>
            {github&&<a className="pf-dark" href={safe(github.href)} target="_blank" rel="noreferrer">GitHub profile ↗</a>}</div>
          <div><a href="#top">Back to top ↑</a><span>© {new Date().getFullYear()} {profile.name} · React + TypeScript</span></div>
        </div>
        <span aria-hidden="true" className="pf-watermark">{profile.name.trim().split(' ')[0]}</span>
      </div>
    </footer>
  </>;
}
