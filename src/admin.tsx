import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { media, type Portfolio, type PortfolioProject } from './portfolio';
import portrait from './professional-portrait.jpg';
import probin from './probin-nibash.png';
import health from './health-chain-logo.png';
import './admin.css';

type EditorState = {
  published: Portfolio; draft: Portfolio | null; revision: number;
  saved: string | null; history: {id: number; stamp: string}[];
};
const icons = {
  Projects: 'M3 5h7l2 3h9v12H3z M3 11h18',
  'Profile & CV': 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21a8 7 0 0 1 16 0',
  Experience: 'M3 7h18v13H3z M8 7V4h8v3 M3 12q9 3 18 0 M12 12v3',
  'About & skills': 'M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6 M9 16h5',
  Contact: 'M3 5h18v14H3z M3 6l9 7 9-7',
  History: 'M3 5v5h5 M3 10a9 9 0 1 1 2 8 M12 7v6l3 2',
};
type Section = keyof typeof icons;
const empty: PortfolioProject = {name:'', category:'', href:'', linkText:'View project', description:'', technologies:[], images:[], illustration:'custom', visible:true};
const date = (stamp: string) => new Date(stamp).toLocaleString('en-GB', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
const errorText = (err: unknown) => err instanceof Error ? err.message : 'Try again.';
const imageTypes = 'image/jpeg,image/png,image/webp';
const asset = (id: string) => '../' + media(id);

async function request<T>(route: string, data: object = {}): Promise<T> {
  const file = data instanceof File;
  const response = await fetch('/api/' + route, {
    method: 'POST', headers: {'X-Portfolio-Editor':'1','Content-Type':file ? 'application/octet-stream' : 'application/json'},
    body: file ? data : JSON.stringify(data),
  });
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Start the local server with Portfolio Editor.cmd.');
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function Field({label, value, change, rows, hint, placeholder}: {
  label:string; value:string; change:(value:string)=>void; rows?:number; hint?:string; placeholder?:string
}) {
  const props = {value, placeholder, onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>change(e.target.value)};
  return <label className={rows ? 'wide' : ''}>{label}{rows ? <textarea rows={rows} {...props}/> : <input {...props}/>}{hint && <small>{hint}</small>}</label>;
}

function Upload({label, onFiles, multiple, pdf}: {label:string; onFiles:(files:File[])=>void; multiple?:boolean; pdf?:boolean}) {
  return <label className="btn file">{label}
    <input type="file" accept={pdf ? 'application/pdf' : imageTypes} multiple={multiple}
      onChange={e=>{ const files = Array.from(e.target.files ?? []); e.target.value=''; if(files.length) onFiles(files); }} />
  </label>;
}

function thumbnail(project: PortfolioProject) {
  if (project.images.length) return asset(project.images[0]);
  switch (project.illustration) {
    case 'amar-salon': return '../amar-salon/p01.webp';
    case 'victory-day': return '../sinodtech-victory-day.jpg';
    case 'probin-logo': return probin;
    case 'health-chain-logo': return health;
  }
}

function Preview({page, close}: {page:Portfolio; close:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const iframe = useRef<HTMLIFrameElement>(null);
  const [mobile, setMobile] = useState(false);
  const send = () => iframe.current?.contentWindow?.postMessage({type:'draft',page},location.origin);
  useEffect(()=>{
    const receive = (e:MessageEvent) => {
      if(e.origin === location.origin && e.source === iframe.current?.contentWindow && e.data?.type === 'ready')
        send();
    };
    window.addEventListener('message',receive);
    dialog.current?.showModal();
    return ()=>window.removeEventListener('message',receive);
  },[page]);
  return <dialog ref={dialog} onCancel={close} className="viewer">
    <div className="row"><strong>Draft preview</strong><button onClick={()=>setMobile(!mobile)}>{mobile ? 'Desktop view' : 'Phone view'}</button>
      <button className="primary" onClick={close}>Close ×</button></div>
    <iframe ref={iframe} onLoad={send} title="Portfolio preview" className={mobile ? 'mobile' : ''} src="/?preview" />
  </dialog>;
}

function Editor({start}: {start:EditorState}) {
  const [state, setState] = useState(start);
  const [page, setPage] = useState(start.draft ?? start.published);
  const [section, setSection] = useState<Section>('Projects');
  const [index, setIndex] = useState<number|null>(null);
  const [message,setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [preview,setPreview] = useState(false);
  const {projects,profile,job,about,skillGroups,contacts} = page;
  const project = index !== null ? projects[index] : null;
  const dirty = JSON.stringify(page) !== JSON.stringify(state.draft ?? state.published);
  const changed = JSON.stringify(page) !== JSON.stringify(state.published);
  const set = (changes: Partial<Portfolio>) => {
    setPage({...page, ...changes}); setMessage(''); setError('');
  };
  const update = (i:number, changes:Partial<PortfolioProject>) =>
    set({projects:projects.map((p,n)=>n===i ? {...p,...changes} : p)});
  const navigate = (area:Section, i:number|null = null) => {
    setSection(area); setIndex(i); setError(''); setMessage(''); window.scrollTo(0,0);
  };
  function move(i:number,delta:number) {
    const items=[...projects];
    items.splice(i+delta,0,...items.splice(i,1)); set({projects:items});
  }
  useEffect(()=>{
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true};
    if(dirty) window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty]);
  async function run(work:()=>Promise<void>) {
    if(busy) return;
    setBusy(true); setError(''); setMessage('');
    try { await work(); } catch(e) {setError(errorText(e));} finally {setBusy(false);}
  }
  function save(action:'draft'|'publish'|'discard') {
    if(action==='publish' && !confirm('Update the portfolio on this computer? The live website will stay the same.')) return;
    if(action==='discard' && !confirm('Discard all draft changes and return to the last local version?')) return;
    void run(async()=>{
      const next = await request<EditorState>('save',{action, revision:state.revision, page});
      setState(next); setPage(next.draft ?? next.published);
      if(action==='discard') setIndex(null);
      setMessage(action==='draft' ? 'Draft saved' : action==='publish' ? 'Updated locally' : 'Draft discarded');
    });
  }
  function upload(files:File[], target:'photo'|'cv'|'gallery') {
    void run(async()=>{
      if(target==='gallery' && project && files.length + project.images.length > 10) throw new Error('Choose up to 10 images per project.');
      const ids:string[]=[];
      for (const file of files) {
        if(file.size > 6*1024*1024) throw new Error('Choose a file up to 6 MB.');
        if(target==='cv' ? file.type!=='application/pdf' : !imageTypes.split(',').includes(file.type)) throw new Error(target==='cv' ? 'Choose a PDF file.' : 'Choose a JPG, PNG or WebP photo.');
        const {id}=await request<{id:string}>('upload',file);
        if(id.endsWith('.pdf') !== (target==='cv')) throw new Error('Check the file type.');
        ids.push(id);
      }
      if (target==='gallery' && project && index!==null) update(index,{images:[...new Set([...project.images,...ids])]});
      else if(target!=='gallery') set({profile:{...profile,[target]:ids[0]}});
    });
  }
  function fields(part:'profile'|'job'|'about', schema:[string,string,number?,string?][]) {
    const values:Record<string,string>=page[part];
    return schema.map(([key,label,rows,hint])=><Field key={key} label={label} hint={hint} rows={rows} value={values[key]}
      change={value=>set({[part]:{...values,[key]:value}})}/>);
  }
  function editProject(p: PortfolioProject,i:number) {
    const change=(values:Partial<PortfolioProject>)=>update(i,values);
    return <>
      <div className="panel form">
        <Field label="Project name" value={p.name} change={name=>change({name})} />
        <Field label="Category" placeholder="Social media design" value={p.category} change={category=>change({category})} />
        <Field label="Description" rows={4} value={p.description} change={description=>change({description})}/>
        <Field label="Project link (optional)" value={p.href} placeholder="https://" change={href=>change({href:href.trim()})}/>
        <Field label="Link text" value={p.linkText} change={linkText=>change({linkText})}/>
        <label className="wide">Tools and skills<input key={'tags'+i+state.revision} defaultValue={p.technologies.join(', ')} placeholder="Figma, Photoshop, Copywriting"
          onChange={e=>change({technologies:[...new Set(e.target.value.split(',').map(s=>s.trim()).filter(Boolean))]})}/>
          <small>Separate items with commas.</small></label>
        <label className="row toggle"><input type="checkbox" checked={p.visible} onChange={()=>change({visible:!p.visible})} /> Show in projects</label>
      </div>
      <div className="panel">
        <div className="row spread"><h2>Project gallery · {p.images.length}/10</h2>
          {p.images.length<10 && <Upload label="Add images" multiple onFiles={files=>upload(files,'gallery')}/>}</div>
        <p>The first photo is the cover. Use JPG, PNG or WebP files up to 6 MB each.</p>
        {p.illustration!=='custom' && <p>Leave the gallery empty to use the original cover. The separate project page stays unchanged.</p>}
        <div className="gallery">{p.images.map((id,n)=><div key={id}>
          <img src={asset(id)} alt={'Photo '+(n+1)} />
          <button disabled={!n} onClick={()=>change({images:[id,...p.images.filter(x=>x!==id)]})}>{n ? 'Set cover' : 'Cover'}</button>
          <button title="Remove image" aria-label={'Remove photo '+(n+1)} onClick={()=>change({images:p.images.filter(x=>x!==id)})}>×</button>
        </div>)}</div>
      </div>
      <div className="row spread"><button className="danger" onClick={()=>{
        if(confirm('Remove this project from the draft?')){set({projects:projects.filter((_,n)=>n!==i)});navigate('Projects');}
      }}>Remove project</button><button onClick={()=>navigate('Projects')}>Back to projects</button></div>
    </>;
  }
  const tabs=Object.keys(icons) as Section[];
  const status=dirty ? 'Unsaved changes' : state.saved ? 'Draft saved · '+date(state.saved) : 'Up to date';
  return <div className="shell">
    <aside>
      <a className="brand" href="/" target="_blank" rel="noreferrer">forhad<span>.</span></a>
      <p className="kicker">Portfolio editor</p>
      <nav aria-label="Edit sections">{tabs.map(tab=><button key={tab} aria-current={section===tab?'page':undefined} onClick={()=>navigate(tab)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={icons[tab]}/></svg>
        {tab}{tab==='Projects' && <span>{projects.length}</span>}</button>)}</nav>
      <div className="owner row"><img alt="" src={profile.photo ? asset(profile.photo):portrait}/><div><strong>{profile.name}</strong><a href="/" target="_blank" rel="noreferrer">View local site ↗</a></div></div>
    </aside>
    <div className="workspace">
      <header>
        <div className="row actions">
          <span className="local">Local only</span>
          <span className="status" role="status">{busy?'Working…':message || status}</span>
          <button disabled={busy||!dirty} onClick={()=>save('draft')}>Save draft</button>
          <button disabled={busy} onClick={()=>setPreview(true)}>Preview</button>
          <button className="primary" disabled={busy||!changed} onClick={()=>save('publish')}>Publish locally</button>
        </div>
        {error && <div className="alert" role="alert">{error}</div>}
      </header>
      <main inert={busy}>
        {project && <button className="link" onClick={()=>navigate('Projects')}>← All projects</button>}
        <div className="heading row spread">
          <div><h1>{project ? (project.name||'New project') : section}</h1>
            {section==='Projects' && !project && <p>{projects.filter(p=>p.visible).length} visible · Change the order or edit a project.</p>}
          </div>
          {section==='Projects' && !project && <button className="primary" onClick={()=>{
            set({projects:[{...empty},...projects]});navigate('Projects',0);
          }}>＋ Add project</button>}
        </div>
        {section==='Projects' && (project && index!==null ? editProject(project,index) :
          <div className="list">{projects.map((p,i)=><article key={i} className={'project row '+(!p.visible?'hidden':'')}>
            <div className="order">
              <button disabled={!i} aria-label={'Move '+p.name+' up'} onClick={()=>move(i,-1)}>↑</button>
              <button disabled={i===projects.length-1} aria-label={'Move '+p.name+' down'} onClick={()=>move(i,1)}>↓</button>
            </div>
            <div className={'thumb '+(p.images.length?'custom':p.illustration)}>{thumbnail(p) ? <img src={thumbnail(p)} alt=""/> : (p.name[0]||'+')}</div>
            <div className="summary"><small>{p.category || 'Uncategorized'}</small><h2>{p.name || 'Untitled project'}</h2></div>
            <button className="visibility" role="switch" aria-label={'Show '+p.name} aria-checked={p.visible} onClick={()=>update(i,{visible:!p.visible})}><i/>{p.visible?'Visible':'Hidden'}</button>
            <button onClick={()=>navigate('Projects',i)}>Edit</button>
          </article>)}
          {!projects.length && <p className="panel">Use Add project to start your collection.</p>}</div>)}
        {section==='Profile & CV' && <>
          <div className="panel row media"><img src={profile.photo ? asset(profile.photo):portrait} alt="Profile" />
            <div><h2>Profile photo</h2><p>JPG, PNG or WebP · Up to 6 MB</p></div>
            <Upload label="Change photo" onFiles={files=>upload(files,'photo')}/>
            {profile.photo && <button onClick={()=>set({profile:{...profile,photo:''}})}>Use original</button>}</div>
          <div className="panel form">{fields('profile',[['name','Full name'],['location','Location'],['headline','Headline',2],['intro','Introduction',4]])}</div>
          <div className="panel row media"><div><h2>CV</h2><a href={profile.cv ? asset(profile.cv) : '/Forhad-Hassan-CV.pdf?original=1'} download="Forhad-Hassan-CV.pdf">Download {profile.cv?'new':'original'} PDF ↓</a>
            <p>PDF only · Up to 6 MB</p></div>
            <Upload label="Replace CV" pdf onFiles={files=>upload(files,'cv')}/>
            {profile.cv && <button onClick={()=>set({profile:{...profile,cv:''}})}>Use original</button>}</div>
        </>}
        {section==='Experience' && <div className="panel form">{fields('job',[
          ['role','Job title'],['company','Company'],['url','Company website'],['period','Dates'],['location','Location'],['responsibilities','Responsibilities',6,'One item per line.']
        ])}</div>}
        {section==='About & skills' && <>
          <div className="panel form">{fields('about',[
            ['bio','About me',5],['degree','Degree'],['university','University'],['url','University website'],['year','Year of study'],
            ['course','Training'],['provider','Training provider'],['duration','Course details'],['languages','Languages'],['roles','Open to work',2],['availability','Location and work preferences',2],
          ])}</div>
          <div className="row spread"><h2>Skills</h2><button onClick={()=>set({skillGroups:[...skillGroups,{name:'',skills:''}]})}>＋ Add group</button></div>
          {skillGroups.map((g,i)=><div className="panel form" key={i}>
            <Field label="Group name" value={g.name} change={name=>set({skillGroups:skillGroups.map((v,n)=>i===n?{...v,name}:v)})}/>
            <button className="danger" onClick={()=>set({skillGroups:skillGroups.filter((_,n)=>n!==i)})}>Remove group</button>
            <Field label="Skills" rows={3} value={g.skills} change={skills=>set({skillGroups:skillGroups.map((v,n)=>i===n?{...v,skills}:v)})}/>
          </div>)}
        </>}
        {section==='Contact' && <>
          <div className="panel"><Field label="Email address" value={page.email} change={email=>set({email})}/></div>
          <div className="row spread"><h2>Contact links</h2><button onClick={()=>set({contacts:[...contacts,{label:'',href:''}]})}>＋ Add link</button></div>
          {contacts.map((item,i)=><div className="panel form contact" key={i}>
            <Field label="Label" value={item.label} change={label=>set({contacts:contacts.map((v,n)=>i===n?{...v,label}:v)})}/>
            <Field label="Link" placeholder="https:// or tel:" value={item.href} change={href=>set({contacts:contacts.map((v,n)=>i===n?{...v,href}:v)})}/>
            <button className="danger" onClick={()=>set({contacts:contacts.filter((_,n)=>i!==n)})}>Remove</button>
          </div>)}
        </>}
        {section==='History' && <>
          <p>Load an earlier page into the editor. Your local site will stay the same until you publish locally.</p>
          {state.history.map(({id,stamp},i)=><div key={id} className="panel row spread"><div><h2>{id===1 ? 'Original portfolio' : 'Version '+id}{!i && ' · Current'}</h2><p>{date(stamp)}</p></div>
            <button onClick={()=>{if(!dirty || confirm('Replace the unsaved changes in the editor?')) void run(async()=>{
              const data=await request<Portfolio>('version',{id});setPage(data);navigate('Projects');setMessage('Loaded version '+id);
            })}}>Load in editor</button></div>)}
        </>}
        <footer className="row spread"><span>Changes stay on this computer.</span>
          {(state.draft || dirty) && <button className="link" onClick={()=>save('discard')}>Discard draft</button>}
          <a href="/" target="_blank" rel="noreferrer">View local site ↗</a>
        </footer>
      </main>
    </div>
    {preview && <Preview page={page} close={()=>setPreview(false)}/>}
  </div>;
}

const root = createRoot(document.getElementById('editor')!);
root.render(<p className="notice">Opening the editor…</p>);
request<EditorState>('editor').then(start=>root.render(<Editor start={start}/>))
  .catch(()=>root.render(<div className="notice"><h1>Local editor</h1><p>Open Portfolio Editor.cmd on your computer, then visit <a href="http://127.0.0.1:4180/admin/">the local editor</a>.</p></div>));
