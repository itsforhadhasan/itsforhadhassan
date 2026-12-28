import {useEffect, useRef, useState} from 'react';
import {lines,media,defaultHireNotes,defaultAreas,defaultLabels,defaultPaidMedia,workflowLink,skillCard,splitSkills,type AdWorkflow,type Portfolio} from './portfolio';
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
  return <div className="pf-field">
    {linkedin && <div className="pf-linkedin pf-reveal">
      <small className="pf-mono">Professional network</small>
      <a href={linkedin.href} target="_blank" rel="noreferrer"><b>Linked<span>in</span></b>
        <span>{profile.name}<small>Connect on LinkedIn</small></span><i>↗</i>
      </a>
    </div>}
    <section id="experience" className="pf-width pf-section">
      <div className="pf-heading"><h2>{page.labels?.experience||<>Work <span>experience</span></>}</h2><p>{profile.headline.replace(/\s+/g,' ')}</p></div>
      <div className="pf-track">
        <article className="pf-record pf-reveal">
          <div className="pf-marker">{initialOf(job.company)}</div>
          <div className="pf-data"><b>{/present|current/i.test(job.period)?'Current position':'Experience'}</b><span>{job.period} · {job.location}</span></div>
          <h3>{job.role}</h3>
          <a className="pf-org" href={safe(job.url)} target="_blank" rel="noreferrer">{job.company}{safe(job.url)?' ↗':''}</a>
          <div className="pf-duty"><strong className="pf-mono">Key responsibilities</strong>
            <ul>{lines(job.responsibilities).map((d,i)=><li key={i}>{d}</li>)}</ul>
          </div>
          <div className="pf-stack"><small className="pf-mono">Areas of work</small><Tags items={splitSkills(page.workAreas??defaultAreas)}/></div>
        </article>
      </div>
    </section>
  </div>;
}

function CoreSkills({page:{skillGroups,labels}}:Props){
  const [expanded,setExpanded]=useState<string|null>(null);
  const groups=skillGroups.map((g,i)=>({name:g.name,...skillCard(g,i)})).filter(g=>g.items.length);
  if(!groups.length)return null;
  return <section id="creative" className="pf-section pf-white" aria-labelledby="skills-title">
    <div className="pf-width">
      <div className="pf-heading"><small className="pf-mono">What I do</small><h2 id="skills-title">{labels?.creative??defaultLabels.creative}</h2></div>
      <div className="pf-studio">{groups.map(({name,items,title,description,tags,icon},i)=>{
        const selected=splitSkills(tags).filter(t=>items.some(item=>item.toLowerCase()===t.toLowerCase()));
        const preview=selected.length?selected:items.slice(0,5);
        const open=expanded===name;
        const count=items.length+(items.length===1?' skill':' skills');
        return <article key={i} className="pf-reveal">
          <div className="pf-skill-head">
            <i><SkillArt index={icon}/></i>
            {items.length>preview.length?
              <button className="pf-mono" aria-label={(open?'Show fewer skills for ':'Show all skills for ')+name}
                aria-expanded={open} aria-controls={'core-skills-'+i} onClick={()=>setExpanded(open?null:name)}>
                {count} <span aria-hidden="true">{open?'−':'+'}</span>
              </button>:<small className="pf-mono">{count}</small>}
          </div>
          <h3>{title.trim()||name}</h3>
          {description && <p>{description}</p>}
          <Tags id={'core-skills-'+i} items={open?items:preview}/>
        </article>;
      })}</div>
    </div>
  </section>;
}

function Workflow({workflow,index}:{workflow:AdWorkflow;index:number}){
  const {platform,heading,intro,steps}=workflow;
  const [category,select]=useState('');
  const groups=new Map<string,string>();
  for(const step of steps){
    const label=step.category.trim(),key=label.toLowerCase();
    if(key && key!=='all' && !groups.has(key))groups.set(key,label);
  }
  const filter=groups.has(category)?category:'';
  const id='workflow-'+(index+1);
  const title=heading.trim()||((platform.trim()||'New')+' workflow');
  return <section className="pf-workflow" id={id} aria-labelledby={id+'-title'}>
    <div className="pf-bar">
      <div className="pf-workflow-copy">
        <h3 id={id+'-title'}>{title}</h3>
        {intro && <p>{intro}</p>}
      </div>
      {groups.size>1 && <div className="pf-buttons" role="group" aria-label={'Filter '+title}>
        {[['','All'],...groups].map(([key,label])=>
          <button key={key} aria-pressed={filter===key} onClick={()=>select(key)}>{label}</button>)}
      </div>}
    </div>
    <div className="pf-campaigns" aria-live="polite">
      {steps.map((step,i)=>{
        if(filter && step.category.trim().toLowerCase()!==filter)return null;
        const href=workflowLink(step.href);
        return <article key={i}>
          {step.category && <small className="pf-mono">{step.category}</small>}
          <h4>{step.title}</h4><p>{step.description}</p>
          {href && step.cta.trim() && <a href={href} {...(href.startsWith('#')?{}:{target:'_blank',rel:'noopener noreferrer'})}>{step.cta} ↗</a>}
        </article>;
      })}
    </div>
  </section>;
}

export function MediaWork({page}:Props){
  const {title,workflows}=page.paidMedia??defaultPaidMedia;
  return <>
    <section className="pf-field pf-section" id="performance" aria-labelledby="performance-title">
      <div className="pf-width">
        <div className="pf-heading pf-ad-heading">
          <h2 id="performance-title">{title}</h2>
          {workflows.length>1 && <div className="pf-ad-jumps" role="group" aria-label="Jump to an ad workflow">
            {workflows.map((w,i)=><a href={'#workflow-'+(i+1)} key={i}>{w.platform||'New workflow'} <span aria-hidden="true">↓</span></a>)}
          </div>}
        </div>
        {workflows.map((w,i)=><Workflow key={i+'-'+w.platform} index={i} workflow={w}/>)}
      </div>
    </section>
    <CoreSkills page={page}/>
  </>;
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
      <div className="pf-heading"><h2>{page.labels?.knowledge||<>Highlighted <span>knowledge</span></>}</h2></div>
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

export function Education({page:{about:a,projects,labels}}:Props){
  const selected=projects.filter(p=>p.visible && ['probin-logo','health-chain-logo'].includes(p.illustration));
  return <section id="education" className="pf-section pf-field">
    <div className="pf-width">
      <div className="pf-heading"><h2>{labels?.education||<>Education <span>& training</span></>}</h2></div>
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

export function Notes({page}:Props){
  const notes=page.hireNotes??defaultHireNotes;
  return <section className="pf-section pf-paper" id="approach">
    <div className="pf-width">
      <div className="pf-heading"><small className="pf-mono">How I work</small><h2>{page.labels?.approach??defaultLabels.approach}</h2></div>
      <div className="pf-board">
        {notes.map(([topic,name,body],i)=><article className="pf-note pf-reveal" key={i}>
          <div><em>{two(i+1)}</em><small className="pf-mono">{topic}</small></div>
          <h3>{name}</h3><p>{body}</p>
        </article>)}
        <div className="pf-sign"><Avatar page={page}/><strong>{page.profile.name}</strong>
          <p>{page.about.languages}</p><a href="#contact">Get in touch ↗</a></div>
      </div>
    </div>
  </section>;
}

// Normalize only for comparison. Preserve the actual addresses in the draft.
function mailbox(address:string){
  const normalized=address.trim().toLowerCase();
  const [local,domain]=normalized.split('@');
  if(domain==='gmail.com'||domain==='googlemail.com'){
    return local.split('+')[0].replaceAll('.','')+'@gmail.com';
  }
  return normalized;
}

export function Outreach({page}:Props){
  const {contacts,email,profile,about}=page;
  const github=contacts.find(c=>c.label.toLowerCase()==='github');
  const [draft,setDraft]=useState(false);
  const [copied,confirmCopy]=useState(false);
  const [reply,setReply]=useState('');
  const recipient=email.trim();
  const sameAddress=!!reply && mailbox(reply)===mailbox(recipient);
  return <>
    <section className="pf-field pf-section" id="contact">
      <div className="pf-width pf-contact">
        <div className="pf-heading">
          <h2>{page.labels?.contact||<>Let’s work <span>together.</span></>}</h2>
          <p>{about.availability}</p>
          <a className="pf-method" href={'mailto:'+email}><small className="pf-mono">Direct email</small>{email} ↗</a>
          <div className="pf-method"><small className="pf-mono">Open to roles in</small>{about.roles}</div>
          <div className="pf-links">{contacts.map((c,i)=><a key={i} href={safe(c.href)}>{c.label} ↗</a>)}</div>
        </div>
        <form className="pf-form" onChange={()=>setDraft(false)} onSubmit={e=>{
          e.preventDefault();
          const form=e.currentTarget;
          const data=new FormData(form);
          const field=(key:string)=>String(data.get(key)??'').trim();
          // Read the submitted address again for autofill and password managers.
          const address=field('reply');
          setReply(address);
          if(mailbox(address)===mailbox(recipient)){
            setDraft(false);
            form.querySelector<HTMLInputElement>('[name="reply"]')?.focus();
            return;
          }
          // Only include optional details the visitor has chosen to show.
          const includeDetails=form.querySelector('details')?.open;
          const name=includeDetails ? field('name') : '';
          const phone=includeDetails ? field('phone') : '';
          const subject=name ? 'Portfolio enquiry from '+name : 'Portfolio enquiry';
          const body=[field('message').replace(/\r?\n/g,'\r\n'),'',...(name?[name]:[]),'Reply to: '+address,
            ...(phone?['WhatsApp: '+phone]:[])].join('\r\n');
          const client=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
          setDraft(true);
          if(client==='gmail'||client==='outlook'){
            const gmail=client==='gmail';
            const compose=new URL(gmail?'https://mail.google.com/mail/':'https://outlook.live.com/mail/0/deeplink/compose');
            if(gmail){
              const account=mailbox(address);
              if(account.endsWith('@gmail.com'))compose.searchParams.set('authuser',account);
              compose.searchParams.set('view','cm');
              compose.searchParams.set('fs','1');
            }
            compose.searchParams.set('to',recipient);
            compose.searchParams.set(gmail?'su':'subject',subject);
            compose.searchParams.set('body',body);
            window.open(compose.toString().replaceAll('+','%20'),'_blank','noopener,noreferrer');
            return;
          }
          location.href='mailto:'+recipient+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
        }}>
          <h3>Get in touch <span>↗</span></h3>
          <div>
            <label>Your email *<input required type="email" name="reply" autoComplete="email"
              maxLength={180} placeholder="you@example.com" onChange={e=>setReply(e.currentTarget.value.trim())}
              aria-invalid={sameAddress} aria-describedby={sameAddress?'reply-error':undefined}/></label>
            {sameAddress && <p id="reply-error" role="alert">That’s my email. Enter yours so I can reply.</p>}
          </div>
          <label>Message *<textarea required name="message" rows={4} maxLength={800} placeholder="Tell me about your project."/></label>
          <details className="pf-extra-contact">
            <summary>Name and WhatsApp (optional)</summary>
            <label>Full name<input name="name" autoComplete="name" maxLength={100} placeholder="Your name"/></label>
            <label>WhatsApp number<input name="phone" type="tel" autoComplete="tel" maxLength={30} placeholder="+880"/></label>
          </details>
          <div className="pf-compose">
            <button className="pf-dark" type="submit" value="app">Open email app ↗</button>
            <button className="pf-dark" type="submit" value="gmail">Gmail ↗</button>
            <button className="pf-dark" type="submit" value="outlook">Outlook web ↗</button>
          </div>
          <small role="status">{draft
            ? 'Check the From account, then press Send in your email app.'
            : 'My address is already filled in. Review your draft and press Send.'}</small>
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
