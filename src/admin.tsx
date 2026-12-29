import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { WorkflowEditor, Position, moveItem } from './ad-workflows';
import { defaultPaidMedia, defaultAreas, defaultSlides, defaultLabels, skillCard, type SkillGroup, defaultHireNotes, type HireNote, initial, offline, salonKeys, salonPreview, type Portfolio, type PortfolioProject } from './portfolio';
import portrait from './professional-portrait.jpg';
import probin from './probin-nibash.png';
import health from './health-chain-logo.png';
import { online, Removal, MediaBusy, PhotoTools, VideoEditor, originalCover, asset, photoTypes as imageTypes, request } from './media-editor';
import { AccountSettings, Login } from './account';
import { Storage, TransferBar, verifyLive } from './publishing';
import { youtubeId, youtubeCover } from './youtube';
import {WorkEditor} from './work-editor';
import {library,normalizedVideos} from './work-library';
import {CoverEditor,Priority,prepareCovers} from './cover-editor';
import {projectCover,reorder} from './project-covers';
import {palette,projectColor,projectPaint} from './project-color';
import './admin.css';

type EditorState = {
  publicHash?:string; published: Portfolio; draft: Portfolio | null; revision: number;
  saved: string | null; history: {id: number; stamp: string}[];
};
const icons = {
  Projects: 'M3 5h7l2 3h9v12H3z M3 11h18',
  'Photos & video': 'M3 4h18v16H3z M3 16l6-6 4 4 3-3 5 5 M16 8h.01',
  'Profile & CV': 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21a8 7 0 0 1 16 0',
  Experience: 'M3 7h18v13H3z M8 7V4h8v3 M3 12q9 3 18 0 M12 12v3',
  'Ad workflows': 'M3 12h4l12-6v14L7 15H3z M7 15l2 6h4l-2-5 M22 10v6',
  'About & skills': 'M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6 M9 16h5',
  'Why hire me': 'M4 3h16v13l-5 5H4z M15 21v-5h5 M8 8h8 M8 12h5',
  Contact: 'M3 5h18v14H3z M3 6l9 7 9-7',
  'Section titles': 'M4 4h16v4 M12 4v16 M8 20h8 M4 12h3 M17 12h3',
  'Storage & sync': 'M3 5h18v6H3z M3 14h18v6H3z M6 8h3 M6 17h3',
  Account: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  History: 'M3 5v5h5 M3 10a9 9 0 1 1 2 8 M12 7v6l3 2',
};
type Section = keyof typeof icons;
const empty: PortfolioProject = {name:'', category:'', href:'', linkText:'View project', description:'', technologies:[], images:[], illustration:'custom', video:'', visible:true, videoRemoved:false, coverRemoved:false, removedImages:[]};
const date = (stamp: string) => new Date(stamp).toLocaleString('en-GB', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
const errorText = (err: unknown) => err instanceof Error ? err.message : 'Try again.';
function Field({label, value, change, rows, hint, placeholder}: {
  label:string; value:string; change:(value:string)=>void; rows?:number; hint?:string; placeholder?:string
}) {
  const props = {value, placeholder, onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>change(e.target.value)};
  return <label className={rows ? 'wide' : ''}>{label}{rows ? <textarea rows={rows} {...props}/> : <input {...props}/>}{hint && <small>{hint}</small>}</label>;
}

function Upload({label, onFiles, multiple, pdf}: {label:string; onFiles:(files:File[])=>void; multiple?:boolean; pdf?:boolean}) {
  return <label className="btn file">{multiple && <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d={icons['Photos & video']}/></svg>}{label}
    <input type="file" accept={pdf ? 'application/pdf' : imageTypes} multiple={multiple}
      onChange={e=>{ const files = Array.from(e.target.files ?? []); e.target.value=''; if(files.length) onFiles(files); }} />
  </label>;
}

function thumbnail(project: PortfolioProject, salon?:string[], removedPosts:boolean[]=[]) {
  const cover=projectCover(project,asset);
  if(cover)return cover;
  if(project.images.length)return asset(project.images[0]);
  if(!project.work && !project.videoRemoved && youtubeId(project.video)) return youtubeCover(youtubeId(project.video));

  switch (project.illustration) {
    case 'amar-salon': {
      const i=salonPreview(removedPosts)[0];
      if(i===undefined) return;
      return salon?.[i]?asset(salon[i]):'../amar-salon/'+salonKeys[i]+'.webp';
    }
    case 'victory-day': return '../sinodtech-victory-day.jpg';
    case 'probin-logo': return probin;
    case 'health-chain-logo': return health;
  }
}

function ProjectBackground({project,cover,change}:{
  project:PortfolioProject; cover?:string; change:(fields:Partial<PortfolioProject>)=>void;
}) {
  const color=projectColor(project);
  const auto=project.backgroundColor===undefined;
  const pick=(value?:string)=>change({backgroundColor:value});
  return <section className="wide project-paint" aria-label="Project background">
    <div className="paint-preview" style={projectPaint(project)} data-clear={!color}>
      {cover && <img src={cover} alt=""/>}
      <strong>{project.name||'New project'}</strong>
    </div>
    <div className="paint-options">
      <div className="row spread"><h2>Project background</h2>
        <output>{auto?'Auto · ':''}{color.toUpperCase()||'No color'}</output>
      </div>
      <div className="paint-swatches" role="group" aria-label="Background colors">
        {Object.entries(palette).map(([name,value])=>
          <button key={name} type="button" style={{backgroundColor:value}} aria-label={name}
            aria-pressed={color.toUpperCase()===value} title={name+' '+value} onClick={()=>pick(value)}>
            {color.toUpperCase()===value && <span style={{color:projectPaint(project).color}}>✓</span>}
          </button>)}
      </div>
      <div className="paint-actions">
        <label className="paint-custom">
          <input type="color" aria-label="Custom background color" value={color||palette.Stone}
            onChange={e=>pick(e.target.value.toUpperCase())}/>
          {color?'Custom color':'Add color'}
        </label>
        <button type="button" onClick={()=>pick()} disabled={auto}>Auto color</button>
        <button type="button" className="danger" disabled={!color} onClick={()=>pick('')}>Remove color</button>
      </div>
    </div>
  </section>;
}

function Preview({page, target, close}: {page:Portfolio; target:string; close:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const iframe = useRef<HTMLIFrameElement>(null);
  const [mobile, setMobile] = useState(false);
  const send = () => iframe.current?.contentWindow?.postMessage({type:'draft',page,section:target},offline?'*':location.origin);
  useLayoutEffect(()=>{
    const receive = (e:MessageEvent) => {
      if((e.origin === location.origin || (offline && e.origin==='null')) && e.source === iframe.current?.contentWindow && e.data?.type === 'ready')
        send();
    };
    window.addEventListener('message',receive);
    dialog.current?.showModal();
    return ()=>window.removeEventListener('message',receive);
  },[page,target]);
  return <dialog ref={dialog} onCancel={close} className="viewer">
    <div className="row"><strong>Draft preview</strong><button onClick={()=>{setMobile(!mobile);requestAnimationFrame(send)}}>{mobile ? 'Desktop view' : 'Phone view'}</button>
      <button className="primary" onClick={close}>Close ×</button></div>
    <iframe ref={iframe} onLoad={()=>{if(!offline || iframe.current?.contentDocument?.URL==='about:srcdoc')send()}} srcDoc={offline?document.getElementById('offline-site')?.textContent||undefined:undefined} title="Portfolio preview" className={mobile ? 'mobile' : ''} src={offline?'./index.html?preview':'/?preview'} />
  </dialog>;
}

function Editor({start, user = ''}: {start:EditorState; user?:string}) {
  const [username,setUsername] = useState(user);
  const [state, setState] = useState(start);
  const [page, setPage] = useState(start.draft ?? start.published);
  const [section, setSection] = useState<Section>('Projects');
  const [projectTab,showTab]=useState<'Details'|'Work folders'|'Cover'>('Details');
  const [aboutTab,setAboutTab]=useState<'About'|'Education'|'Skills'>('About');
  const [mediaTab,setMediaTab]=useState<'Project media'|'Photo & intro'>('Project media');
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState<'All'|'Visible'|'Hidden'>('All');
  const [index, setIndex] = useState<number|null>(null);
  const [message,setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [openVideo,setOpenVideo] = useState(false);
  const [preview,setPreview] = useState(false);
  const {projects,profile,job,about,skillGroups,contacts,film,salon,removed} = page;
  const ads=page.paidMedia??defaultPaidMedia;
  const [selectedFlow,selectFlow]=useState(0);
  const [titlePreview,chooseTitle]=useState<keyof typeof defaultLabels>('work');
  const flowIndex=Math.min(selectedFlow,ads.workflows.length-1);
  const slides=page.slides??defaultSlides;
  function updateSkills(i:number,edits:Partial<SkillGroup>){
    set({skillGroups:skillGroups.map((g,n)=>i===n?{...g,...edits}:g)});
  }
  const cards=page.hireNotes??defaultHireNotes;
  const matches=projects.map((p,i)=>({p,i})).filter(({p})=>
    (filter==='All'||p.visible===(filter==='Visible')) &&
    [p.name,p.category,...p.technologies].some(value=>value.toLowerCase().includes(query.trim().toLowerCase())));
  const project = index !== null ? projects[index] : null;
  const dirty = JSON.stringify(page) !== JSON.stringify(state.draft ?? state.published);
  const changed = JSON.stringify(page) !== JSON.stringify(state.published);
  const set = (changes: Partial<Portfolio>) => {
    setPage({...page, ...changes}); setMessage(''); setError('');
  };
  const update = (i:number, changes:Partial<PortfolioProject>) =>
    set({projects:projects.map((p,n)=>n===i ? {...p,...changes} : p)});
  const navigate = (area:Section, i:number|null = null) => {
    showTab('Details'); setOpenVideo(false); setSection(area); setIndex(i); setError(''); setMessage(''); window.scrollTo(0,0);
  };
  function move(from:number,to:number) {
    if(from===to || to<0 || to>=projects.length)return;
    set({projects:reorder(projects,from,to)});
    if(index===from)setIndex(to);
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
    if(offline && action==='discard'){setPage(start.published);setIndex(null);setMessage('');setError('');return;}
    if(action==='publish' && !confirm(online?'Publish to your public site? Public text, images, CV and video links can remain in GitHub history even after removal.':'Update the portfolio on this computer? The live website will stay the same.')) return;
    if(action==='discard' && !confirm('Discard all draft changes and return to the last published version?')) return;
    void run(async()=>{
      const ready=action==='discard'?page:await prepareCovers(page);
      const next = await request<EditorState>('save',{action, revision:state.revision, page:ready});
      setState(next); setPage(next.draft ?? next.published);
      if(action==='discard'){setIndex(null);selectFlow(0);}
      if(action==='publish' && online) {
        setMessage('Checking the public site…');
        try { await verifyLive(next); } catch (err) { setMessage('Not verified'); throw err; }
        setMessage('Live verified · Version '+next.history[0].id);
      } else setMessage(action==='draft'?'Draft saved':action==='publish'?'Updated locally':'Draft discarded');
    });
  }
  useEffect(()=>{
    const shortcut=(e:KeyboardEvent)=>{
      if(!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||e.key.toLowerCase()!=='s')return;
      e.preventDefault();
      if(!offline && dirty && !busy && !document.querySelector('dialog[open]') &&
        section!=='Account' && section!=='Storage & sync')save('draft');
    };
    window.addEventListener('keydown',shortcut);
    return ()=>window.removeEventListener('keydown',shortcut);
  });
  function upload(files:File[], target:'cv'|'gallery', slot=index, category='') {
    void run(async()=>{
      const project=slot===null ? null : projects[slot];
      if(target==='gallery' && project && files.length+library(project,removed.posts).entries.length>500)
        throw new Error('Choose fewer images. A project can hold up to 500 items.');
      const ids:string[]=[];
      for (const file of files) {
        if((target==='cv'||!online) && file.size > 6*1024*1024) throw new Error('Choose a file up to 6 MB.');
        if(target==='cv' ? file.type!=='application/pdf' : !imageTypes.split(',').includes(file.type)) throw new Error(target==='cv' ? 'Choose a PDF file.' : 'Choose a JPG, PNG or WebP photo.');
        const {id}=await request<{id:string}>('upload',file);
        if(!offline && id.endsWith('.pdf') !== (target==='cv')) throw new Error('Check the file type.');
        ids.push(id);
      }
      if (target==='gallery' && project && slot!==null) {
        const images=[...project.images];
        const work=library(project,removed.posts);
        const entries=[...work.entries];
        for(const id of ids){
          if(entries.some(ref=>ref.kind==='image'&&images[ref.index]===id&&ref.category===category))continue;
          entries.push({kind:'image',folder:'images',category,index:images.length});
          images.push(id);
        }
        if(images.length===project.images.length){setMessage('Already in this category');return;}
        update(slot,{...normalizedVideos(project),images,work:{...work,images:work.images||[],entries},
          removedImages:project.removedImages.filter(x=>!ids.includes(x.id))});
        if(index!==slot) showMedia(slot);
        setMessage('Images added · Not published');
        requestAnimationFrame(()=>document.querySelector('#project-media .work-cell:last-of-type')?.scrollIntoView({block:'nearest'}));
      }
      else if(target!=='gallery') set({profile:{...profile,[target]:ids[0]},removed:{...removed,cv:false}});
    });
  }
  function fields(part:'profile'|'job'|'about', schema:[string,string,number?,string?][]) {
    const values:Record<string,string>=page[part];
    return schema.map(([key,label,rows,hint])=><Field key={key} label={label} hint={hint} rows={rows} value={values[key]}
      change={value=>set({[part]:{...values,[key]:value}})}/>);
  }
  function toggle(key:'photo'|'cv'|'video'|'poster') {
    set({removed:{...removed,[key]:!removed[key]}});
  }
  const profilePhoto=<div className="panel row media">
    {!removed.photo && <img src={profile.photo ? asset(profile.photo):portrait} alt="Profile" />}
    <div><h2>Profile photo</h2><p>{removed.photo?'Removed from the page.':online?'JPG, PNG or WebP · Automatic WebP optimization':'JPG, PNG or WebP · Up to 6 MB'}</p></div>
    <PhotoTools label="profile photo" src={profile.photo?asset(profile.photo):portrait} ratio={1} removed={removed.photo}
      change={photo=>set({profile:{...profile,photo},removed:{...removed,photo:false}})} replaceLabel={removed.photo?'Add photo':'Change photo'}/>
    {profile.photo && !removed.photo && <button onClick={()=>set({profile:{...profile,photo:''}})}>Use original</button>}
    <Removal label="photo" removed={removed.photo} toggle={()=>toggle('photo')}/>
  </div>;
  const poster=removed.poster ? '' : film.poster ? asset(film.poster) : film.video ? '' : originalCover;
  const setPoster=(poster:string)=>set({film:{...film,poster},removed:{...removed,poster:false}});
  function mediaActions(p:PortfolioProject,i:number) {
    const full=library(p,removed.posts).entries.length>=500;
    return <div className="media-actions">
      {!full && <Upload label="Add images" multiple onFiles={files=>upload(files,'gallery',i)}/>}
      {!full && <button onClick={()=>{showMedia(i);setOpenVideo(true)}}>Add video</button>}
      <button onClick={()=>showMedia(i)}>Work folders</button>
    </div>;
  }
  function showMedia(i:number) {
    navigate('Projects',i);
    showTab('Work folders');
  }
  function editProject(p: PortfolioProject,i:number) {
    const change=(part:Partial<PortfolioProject>,extra:Partial<Portfolio>={})=>
      set({...extra,projects:projects.map((v,n)=>n===i?{...v,...part}:v)});
    const paint=<ProjectBackground project={p} cover={thumbnail(p,salon,removed.posts)} change={change}/>;
    return <>
      <div className="editor-switch" role="group" aria-label="Project sections">
        {(['Details','Work folders','Cover'] as const).map(tab=>
          <button key={tab} aria-pressed={projectTab===tab} onClick={()=>showTab(tab)}>{tab}</button>)}
      </div>
      <div hidden={projectTab!=='Work folders'}>
      <WorkEditor key={i} page={page} project={p} change={change} upload={(files,category)=>upload(files,'gallery',i,category)}
        openVideo={openVideo} clearOpen={()=>setOpenVideo(false)}/>
      </div>
      <div hidden={projectTab!=='Cover'}>
      <CoverEditor project={p} posts={removed.posts} change={change} run={run}/>
      {projectTab==='Cover' && <div className="panel">{paint}</div>}
      </div>
      <div hidden={projectTab!=='Details'}>
      <div className="panel form project-details-form">
        <Field label="Project name" value={p.name} change={name=>change({name})} />
        <Field label="Project category" placeholder="Social media design" value={p.category} change={category=>change({category})} />
        {projectTab==='Details' && paint}
        <Field label="Description (optional with media or a link)" rows={4} value={p.description} change={description=>change({description})}/>
        <div className="wide"><h2>Work links</h2><p>The main link appears on the project page. Make sure visitors can open it.</p></div>
        <Field label="Main project link (optional)" value={p.href} placeholder="https://" change={href=>change({href:href.trim()})}/>
        <Field label="Link text" value={p.linkText} change={linkText=>change({linkText})}/>
        <div className="wide row spread">
          <button onClick={()=>{showTab('Work folders'); requestAnimationFrame(()=>document.getElementById('add-client-link')?.click())}}>＋ Add work link</button>
          {p.href.startsWith('https://') && <a href={p.href} target="_blank" rel="noreferrer">Test main link ↗</a>}
        </div>
        <label className="wide">Tools and skills<input key={'tags'+i+state.revision} defaultValue={p.technologies.join(', ')} placeholder="Figma, Photoshop, Copywriting"
          onChange={e=>change({technologies:[...new Set(e.target.value.split(',').map(s=>s.trim()).filter(Boolean))]})}/>
          <small>Separate items with commas.</small></label>
        <label className="row toggle"><input type="checkbox" checked={p.visible} onChange={()=>change({visible:!p.visible})} /> Show in projects</label>
      </div>
      <div className="row spread"><button className="danger" onClick={()=>{
        if(confirm('Remove this project from the draft?')){set({projects:projects.filter((_,n)=>n!==i)});navigate('Projects');}
      }}>Remove project</button><button onClick={()=>navigate('Projects')}>Back to projects</button></div>
      </div>
    </>;
  }
  const previewTarget=({
    Projects:'work','Photos & video':mediaTab==='Project media'?'work':removed.video?'top':'featured',
    'Ad workflows':flowIndex===0?'performance':'workflow-'+(flowIndex+1),'Section titles':titlePreview==='featured'&&removed.video?'about':titlePreview,
    Experience:'experience','Why hire me':'approach',Contact:'contact',
    'About & skills':aboutTab==='Education'?'education':aboutTab==='Skills'?'creative':'about',
    'Profile & CV':'top', History:'top', Account:'top', 'Storage & sync':'top'
  })[section];
  const focusNew=useRef('');
  useLayoutEffect(()=>{
    if(!focusNew.current)return;
    document.querySelector<HTMLInputElement>(focusNew.current)?.focus();
    focusNew.current='';
  });
  function addProject(linkOnly=false){
    focusNew.current='.project-details-form input';
    setQuery('');setFilter('All');
    const next=linkOnly?{...empty,category:'Project',linkText:'View work'}:{...empty};
    set({projects:[next,...projects]});
    navigate('Projects',0);
  }
  const tabs=(Object.keys(icons) as Section[]).filter(t=>online || (t!=='Account' && t!=='Storage & sync'));
  const status=dirty?'Unsaved changes':state.saved?'Draft saved · '+date(state.saved):online?'Live · Version '+state.history[0].id:'Up to date';
  return <MediaBusy.Provider value={setBusy}><div className="shell">
    <aside inert={busy}>
      <a className="brand" href="/" target="_blank" rel="noreferrer"><b>FH</b> Forhad<span>.</span></a>
      <p className="kicker">Portfolio editor</p>
      <nav aria-label="Edit sections">{tabs.map(tab=><button key={tab} className={tab===(online?'Storage & sync':'History')?'editor-divider':undefined} aria-current={section===tab?'page':undefined} onClick={()=>navigate(tab)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={icons[tab]}/></svg>
        {tab}{tab==='Projects' && <span>{projects.length}</span>}</button>)}</nav>
      <div className="owner row"><img alt="" src={profile.photo ? asset(profile.photo):portrait}/><div><strong>{profile.name}</strong><a href="/" target="_blank" rel="noreferrer">{online?'View live site':'View local site'} ↗</a></div></div>
    </aside>
    <div className="workspace">
      <header>
        <div className="mobile-menu">
          <select aria-label="Edit section" disabled={busy} value={section} onChange={e=>navigate(e.target.value as Section)}>
            {tabs.map(tab=><option key={tab}>{tab}</option>)}
          </select>
          <a href="/" target="_blank" rel="noreferrer">{online?'Live site':'View site'} ↗</a>
        </div>
        <div className="row actions" data-dirty={dirty}>
          <span className="local">{offline?'Preview only':online?'Online editor':'Local only'}</span>
          <span className="status" role="status" aria-live="polite">{busy?(message==='Checking the public site…'?message:'Working…'):message || status}</span>
          {section!=='Account' && section!=='Storage & sync' && <>
          <button title="Save a private draft (Ctrl+S)" aria-keyshortcuts="Control+S Meta+S" disabled={offline||busy||!dirty} onClick={()=>save('draft')}>Save draft</button>
          <button disabled={busy} onClick={()=>setPreview(true)}>Preview</button>
          <button className="primary" disabled={offline||busy||!changed} onClick={()=>save('publish')}>{online?'Publish':'Publish locally'}</button>
          </>}
          {online && <button className="logout" disabled={busy} onClick={async()=>{if(!dirty||confirm('Sign out and lose unsaved changes?')){try{await request('logout');location.reload()}catch(e){setError(errorText(e))}}}}>Sign out</button>}
        </div>
        {online && <TransferBar/>}
        {error && <div className="alert" role="alert">{error}</div>}
      </header>
      <main inert={busy}>
        {online && !username && section!=='Account' && <p className="offline-note">Using your key for 30 minutes. <button className="link" onClick={()=>navigate('Account')}>Set up username and password</button></p>}
        {offline && <p className="offline-note">You can try changes here. Open <strong>Portfolio Editor.cmd</strong> to save them.</p>}
        {project && <button className="link" onClick={()=>navigate('Projects')}>← All projects</button>}
        <div className="heading row spread">
          <div><h1>{project ? (project.name||'New project') : section}</h1>
            {section==='Projects' && !project && <p>{projects.filter(p=>p.visible).length} of {projects.length} visible · Set the display order with Priority.</p>}
          </div>
          {project && index!==null && <Priority project={project} index={index} count={projects.length} move={move}/>}
          {section==='Projects' && !project && <div className="row new-actions">
            <button onClick={()=>addProject(true)}>＋ Link project</button>
            <button className="primary" onClick={()=>addProject()}>＋ Add project</button>
          </div>}
        </div>
        {section==='Projects' && !project &&
          <div className="project-filters">
            <label className="find-project">
              <svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
              <input type="search" aria-label="Find a project" placeholder="Search projects, categories or tools" value={query} onChange={e=>setQuery(e.target.value)}/>
            </label>
            <div className="editor-switch" role="group" aria-label="Filter by visibility">
              {(['All','Visible','Hidden'] as const).map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}
            </div>
          </div>}
        {section==='Projects' && (project && index!==null ? editProject(project,index) :
          <div className="list">{matches.map(({p,i})=><article key={i} className={'project row '+(!p.visible?'hidden':'')}>
            <Priority project={p} index={i} count={projects.length} move={move}/>
            <div style={projectPaint(p)} className={'thumb '+(projectCover(p,asset)||p.images.length?'custom':p.illustration)}>{thumbnail(p,salon,removed.posts) ? <img src={thumbnail(p,salon,removed.posts)} alt=""/> : (p.name[0]||'+')}</div>
            <div className="summary"><small>{p.category || 'Uncategorized'}</small><h2>{p.name || 'Untitled project'}</h2>{mediaActions(p,i)}</div>
            <button className="visibility" role="switch" aria-label={'Show '+p.name} aria-checked={p.visible} onClick={()=>update(i,{visible:!p.visible})}><i/>{p.visible?'Visible':'Hidden'}</button>
            <button className="edit-project" onClick={()=>navigate('Projects',i)}>Edit</button>
          </article>)}
          {!!projects.length&&!matches.length && <div className="empty-list">No matching projects. <button className="link" onClick={()=>{setFilter('All');setQuery('')}}>Clear filters</button></div>}
          {!projects.length && <p className="panel">Use Add project to start your collection.</p>}</div>)}
        {section==='Ad workflows' && <WorkflowEditor data={ads} index={flowIndex} select={selectFlow} change={paidMedia=>set({paidMedia})}/>}
        {section==='Section titles' && <>
          <p>Change the main headings on your portfolio. Use Ad workflows for the paid media title.</p>
          <div className="panel form">
            {(Object.keys(defaultLabels) as (keyof typeof defaultLabels)[]).map(key=>
              <label key={key}>{defaultLabels[key]}
                <input maxLength={72} onFocus={()=>chooseTitle(key)} value={page.labels?.[key]??defaultLabels[key]} onChange={e=>{
                  const labels={...page.labels};
                  if(e.target.value===defaultLabels[key]) delete labels[key]; else labels[key]=e.target.value;
                  set({labels});
                }}/>
              </label>)}
          </div>
          <button disabled={!Object.keys(page.labels??{}).length} onClick={()=>{
            if(confirm('Restore the original section titles in this draft?'))set({labels:{}});
          }}>Restore titles</button>
        </>}
        {section==='Photos & video' && <>
          <div className="editor-switch" role="group" aria-label="Media sections">
            {(['Project media','Photo & intro'] as const).map(tab=><button key={tab} aria-pressed={mediaTab===tab} onClick={()=>setMediaTab(tab)}>{tab}</button>)}
          </div>
          {mediaTab==='Photo & intro'?<>
          {profilePhoto}
          <VideoEditor key={film.video+String(removed.video)} id={film.video} intro poster={poster}
            removed={removed.video} toggle={()=>toggle('video')}
            cover={setPoster}
            change={(video,clip)=>set({removed:{...removed,video:false,poster:clip?removed.poster:false},film:video?{video,poster:clip?film.poster:'',credit:clip?film.credit:''}:{...initial.film}})}/>
          {!removed.video && <><div className="panel row media movie-cover">
            {poster && <img src={poster} alt="Video cover"/>}
            <div><h2>Video cover</h2><p>{removed.poster?'Removed from the video.':poster?'16:9 works best.':'Choose an image or use a video frame.'}</p></div>
            {poster ? <PhotoTools label="video cover" src={poster} ratio={16/9} change={setPoster} replaceLabel="Change cover"/>
              : <Upload label="Add cover" onFiles={files=>run(async()=>{
                if((!online && files[0].size>6*1024*1024) || !imageTypes.split(',').includes(files[0].type))throw new Error('Choose an image up to 6 MB.');
                const {id}=await request<{id:string}>('upload',files[0]);
                setPoster(id);
              })}/>}
            {(poster || removed.poster) && <Removal label="cover" removed={removed.poster} toggle={()=>toggle('poster')}/>}
            {film.poster && !film.video && !removed.poster && <button onClick={()=>setPoster('')}>Use original</button>}
          </div>
          <div className="panel"><Field label="Video credit (optional)" value={film.credit} change={credit=>set({film:{...film,credit}})}/>
            {film.video && <p>{youtubeId(film.video)?'YouTube supplies the default thumbnail and captions.':'The original captions only appear with the original video.'}</p>}</div></>}
          </>:<div className="panel project-media-list"><h2>Project photos and videos</h2>
            {projects.map((p,n)=><div className="row media-row" key={n}>
              {thumbnail(p,salon,removed.posts)&&<img src={thumbnail(p,salon,removed.posts)} alt=""/>}
              <Priority project={p} index={n} count={projects.length} move={move}/>
              <strong>{p.name||'Untitled project'}</strong>
              {mediaActions(p,n)}
            </div>)}
          </div>}
        </>}
        {section==='Profile & CV' && <>
          {profilePhoto}
          <div className="panel form">{fields('profile',[['name','Full name'],['location','Location'],['headline','Headline',2],['intro','Introduction',4]])}</div>
          <section className="panel extra-slides">
            <div className="row spread"><h2>Homepage slides</h2>
              <button disabled={slides.length>=5} onClick={()=>set({slides:[...slides,'']})}>＋ Add slide</button>
            </div>
            <p>Your headline appears first. Use a line break to split a slide into two lines.</p>
            {slides.map((slide,i)=><div className="row slide-input" key={i}>
              <label>Slide {i+2}<textarea rows={2} maxLength={60} value={slide} onChange={e=>set({slides:slides.map((v,n)=>n===i?e.target.value:v)})}/></label>
              <Position name={'Extra slide '+(i+1)} index={i} count={slides.length} move={to=>set({slides:moveItem(slides,i,to)})}/>
              <button className="danger" onClick={()=>{if(confirm('Remove this slide from the draft?'))set({slides:slides.filter((_,n)=>n!==i)})}}>Remove</button>
            </div>)}
          </section>
          <div className="panel row media"><div><h2>CV</h2>{removed.cv?<p>Removed from the page.</p>:<a href={profile.cv ? asset(profile.cv) : '/Forhad-Hassan-CV.pdf?original=1'} download="Forhad-Hassan-CV.pdf">Download {profile.cv?'new':'original'} PDF ↓</a>}
            <p>PDF only · Up to 6 MB</p></div>
            <Upload label={removed.cv?"Add CV":"Replace CV"} pdf onFiles={files=>upload(files,'cv')}/>
            <Removal label="CV" removed={removed.cv} toggle={()=>toggle('cv')}/>
            {profile.cv && !removed.cv && <button onClick={()=>set({profile:{...profile,cv:''}})}>Use original</button>}</div>
        </>}
        {section==='Experience' && <div className="panel form">{fields('job',[
          ['role','Job title'],['company','Company'],['url','Company website'],['period','Dates'],['location','Location'],['responsibilities','Responsibilities',6,'One item per line.']
        ])}
          <Field label="Areas of work" rows={2} hint="Separate the tags with commas." value={page.workAreas??defaultAreas} change={workAreas=>set({workAreas})}/>
        </div>}
        {section==='About & skills' && <>
          <div className="editor-switch" role="group" aria-label="About sections">
            {(['About','Education','Skills'] as const).map(tab=><button key={tab} aria-pressed={aboutTab===tab} onClick={()=>setAboutTab(tab)}>{tab}</button>)}
          </div>
          {aboutTab==='About' && <div className="panel form">{fields('about',[
            ['bio','About me',5],['languages','Languages'],['roles','Open to work',2],['availability','Location and work preferences',2],
          ])}</div>}
          {aboutTab==='Education' && <div className="panel form">{fields('about',[
            ['degree','Degree'],['university','University'],['url','University website'],['year','Year of study'],
            ['course','Training'],['provider','Training provider'],['duration','Course details'],
          ])}</div>}
          {aboutTab==='Skills' && <div className="group-list">
          <div className="row spread"><h2>Skills</h2><button disabled={skillGroups.length>=20} onClick={()=>set({skillGroups:[...skillGroups,{name:'',skills:''}]})}>＋ Add group</button></div>
          {skillGroups.map((g,i)=>{
            const {title,description,tags}=skillCard(g,i);
            const card={title,description,tags};
            return <div className="panel form" key={i}>
              <Field label="Group name" value={g.name} change={name=>updateSkills(i,{name})}/>
              <div className="row spread">
                <Position name={'Skill group '+(i+1)} count={skillGroups.length} index={i} move={to=>set({skillGroups:moveItem(skillGroups,i,to)})}/>
                <button className="danger" onClick={()=>{if(confirm('Remove this skill group from the draft?'))set({skillGroups:skillGroups.filter((_,n)=>n!==i)})}}>Remove group</button>
              </div>
              <Field label="Skills" rows={3} hint="Separate skills with commas. These also appear in Highlighted knowledge." value={g.skills} change={skills=>updateSkills(i,{skills})}/>
              <label>Core skills card title<input maxLength={72} placeholder={g.name} value={title} onChange={e=>updateSkills(i,{card:{...card,title:e.target.value}})}/></label>
              <label>Featured skills<input maxLength={320} placeholder="First five skills" value={tags} onChange={e=>updateSkills(i,{card:{...card,tags:e.target.value}})}/><small>Choose names from Skills, separated by commas.</small></label>
              <label className="wide">Card description<textarea rows={3} maxLength={360} value={description} onChange={e=>updateSkills(i,{card:{...card,description:e.target.value}})}/></label>
            </div>;
          })}
          </div>}
        </>}
        {section==='Why hire me' && <div className="note-edit">
          <div className="row spread"><p>Preview your cards before you publish.</p>
            <button disabled={cards.length>=16} onClick={()=>{
              focusNew.current='.note-card:last-child input';
              set({hireNotes:[...cards,['','','']]});
            }}>＋ Add card</button></div>
          {cards.map((card,i)=><section key={i} className="panel note-card">
            <div className="row spread note-controls">
              <h2><span>{String(i+1).padStart(2,'0')}</span> {card[1]||'Card title'}</h2>
              <div className="row flow-tools">
                <Position name={'Card '+(i+1)} count={cards.length} index={i} move={to=>set({hireNotes:moveItem(cards,i,to)})}/>
                <button disabled={cards.length===1} className="danger" onClick={()=>{if(confirm('Remove this card from the draft?'))set({hireNotes:cards.filter((_,n)=>n!==i)})}}>Remove card</button>
              </div>
            </div>
            <div className="form">
              {(['Topic','Title','Description'] as const).map((key,k)=>{
                const max=[48,72,240][k];
                const props={value:card[k],maxLength:max,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>{
                  const copy:HireNote=[...card];
                  copy[k]=e.target.value;
                  set({hireNotes:cards.map((item,n)=>n===i?copy:item)});
                }};
                return <label key={key} className={k===2?'wide':''}>{key}
                  {k===2?<textarea rows={3} {...props}/>:<input {...props}/>}
                  <small>{card[k].length} / {max}</small>
                </label>;
              })}
            </div>
          </section>)}
        </div>}
        {section==='Contact' && <>
          <div className="panel"><Field label="Email address" value={page.email} change={email=>set({email})}/></div>
          <div className="row spread"><h2>Contact links</h2><button onClick={()=>set({contacts:[...contacts,{label:'',href:''}]})}>＋ Add link</button></div>
          {contacts.map((item,i)=><div className="panel form contact" key={i}>
            <Field label="Label" value={item.label} change={label=>set({contacts:contacts.map((v,n)=>i===n?{...v,label}:v)})}/>
            <Field label="Link" placeholder="https:// or tel:" value={item.href} change={href=>set({contacts:contacts.map((v,n)=>i===n?{...v,href}:v)})}/>
            <button className="danger" onClick={()=>set({contacts:contacts.filter((_,n)=>i!==n)})}>Remove</button>
          </div>)}
        </>}
        {online && section==='Storage & sync' && <Storage release={state}/>}
        {online && section==='Account' && <AccountSettings username={username} onSetup={async()=>{
          const info=await request<{username:string}>('access');
          setUsername(info.username);
        }}/> }
        {section==='History' && <>
          <p>Load an earlier page into the editor. The site stays the same until you publish.</p>
          {state.history.map(({id,stamp},i)=><div key={id} className="panel row spread"><div><h2>{id===1 ? 'Original portfolio' : 'Version '+id}{!i && ' · Current'}</h2><p>{date(stamp)}</p></div>
            <button onClick={()=>{if(!dirty || confirm('Replace the unsaved changes in the editor?')) void run(async()=>{
              const data=offline?initial:await request<Portfolio>('version',{id});setPage(data);navigate('Projects');setMessage('Loaded version '+id);
            })}}>Load in editor</button></div>)}
        </>}
        <footer className="row spread"><span>{offline?'Changes reset on reload.':online?'Drafts are private until you publish.':'Changes stay on this computer.'}</span>
          {(state.draft || dirty) && <button className="link" onClick={()=>save('discard')}>Discard draft</button>}
          <a href="/" target="_blank" rel="noreferrer">{online?'View live site':'View local site'} ↗</a>
        </footer>
      </main>
    </div>
    {preview && <Preview target={previewTarget} page={page} close={()=>setPreview(false)}/>}
  </div></MediaBusy.Provider>;
}

const root = createRoot(document.getElementById('editor')!);
root.render(<p className="notice">Opening the editor…</p>);
async function openEditor(username:string) {
  const start=await request<EditorState>('editor');
  if(online)void request('sync-archive').catch(()=>{});
  root.render(<Editor start={start} user={username}/>);
}
if(online) root.render(<Login open={openEditor}/>);
else if(offline) root.render(<Editor start={{published:initial,revision:0,saved:null,draft:null,history:[{id:1,stamp:new Date().toISOString()}]}}/>);
else request<EditorState>('editor').then(start=>root.render(<Editor start={start}/>))
  .catch(()=>root.render(<div className="notice"><h1>Local editor</h1><p>Open Portfolio Editor.cmd on your computer, then visit <a href="http://127.0.0.1:4180/admin/">the local editor</a>.</p></div>));
