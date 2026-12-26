import {useLayoutEffect, useRef, useState} from 'react';
import {workflowLink, type AdStep, type AdWorkflow, type PaidMedia} from './portfolio';

function newStep():AdStep {
  return {category:'',title:'',description:'',cta:'Discuss a campaign',href:'#contact'};
}

export function moveItem<T>(items:T[],from:number,to:number) {
  const copy=[...items];
  copy.splice(to,0,...copy.splice(from,1));
  return copy;
}

export function Position({name,index,count,move}:{name:string;index:number;count:number;move:(to:number)=>void}) {
  if(count<2)return null;
  return <label className="position-control">Position
    <select aria-label={name+' position'} value={index} onChange={e=>move(Number(e.target.value))}>
      {Array.from({length:count},(_,i)=><option key={i} value={i}>{i+1}</option>)}
    </select>
  </label>;
}

type Props={data:PaidMedia;change:(next:PaidMedia)=>void;index:number;select:(next:number)=>void};

export function WorkflowEditor({data,change,index,select}:Props) {
  const {workflows}=data;
  const active=workflows[index];
  const [current,edit]=useState<number|null>(null);
  const pendingFocus=useRef('');
  useLayoutEffect(()=>{
    if(!pendingFocus.current)return;
    const el=document.getElementById(pendingFocus.current);
    pendingFocus.current='';
    el?.scrollIntoView({block:'start'});
    el?.querySelector<HTMLInputElement>('input')?.focus({preventScroll:true});
  });
  const update=(patch:Partial<AdWorkflow>)=>change({...data,workflows:workflows.map((w,i)=>i===index?{...w,...patch}:w)});
  const choose=(n:number)=>{select(n);edit(null)};
  const addWorkflow=()=>{
    pendingFocus.current='workflow-info';
    change({...data,workflows:[...workflows,{platform:'',heading:'',intro:'',steps:[newStep()]}]});
    select(workflows.length); edit(0);
  };
  const removeWorkflow=()=>{
    if(!confirm('Remove '+(active.platform||'this workflow')+' and all its steps from the draft?'))return;
    change({...data,workflows:workflows.filter((_,i)=>i!==index)});
    choose(Math.max(0,index-1));
  };
  const addStep=()=>{
    pendingFocus.current='ad-step-'+active.steps.length;
    update({steps:[...active.steps,newStep()]});
    edit(active.steps.length);
  };
  const categories=[...new Set(active.steps.map(s=>s.category.trim()).filter(Boolean))];
  const addButton=<button className="primary" disabled={active.steps.length>=20} onClick={addStep}>＋ Add step</button>;
  return <div className="flow-editor">
    <p>Visitors see every workflow in order. Choose one to edit its steps.</p>
    <div className="panel flow-top">
      <label>Section title<input value={data.title} maxLength={72} onChange={e=>change({...data,title:e.target.value})}/></label>
      <div className="row spread">
        <div className="editor-switch" role="group" aria-label="Choose a workflow">
          {workflows.map((w,i)=><button key={i} aria-pressed={i===index} onClick={()=>choose(i)}>{w.platform||'New workflow'}</button>)}
        </div>
        <button onClick={addWorkflow} disabled={workflows.length>=8}>＋ Add workflow</button>
      </div>
    </div>
    <div className="panel" id="workflow-info">
      <div className="row spread">
        <h2>{active.platform.trim()||'New workflow'}</h2>
        <div className="row flow-tools">
          <Position name="Workflow" index={index} count={workflows.length} move={n=>{
            change({...data,workflows:moveItem(workflows,index,n)});select(n);
          }}/>
          {workflows.length>1 && <button className="danger" onClick={removeWorkflow}>Remove workflow</button>}
        </div>
      </div>
      <div className="form">
        <label>Platform name<input maxLength={36} value={active.platform} placeholder="Meta Ads" onChange={e=>update({platform:e.target.value})}/></label>
        <label>Workflow heading (optional)<input value={active.heading} maxLength={80} placeholder={(active.platform||'Platform')+' workflow'} onChange={e=>update({heading:e.target.value})}/></label>
        <label className="wide">Introduction<textarea rows={2} maxLength={400} value={active.intro} onChange={e=>update({intro:e.target.value})}/></label>
      </div>
    </div>
    <div className="row spread">
      <h2>Steps <small>{active.steps.length} / 20</small></h2>
      {addButton}
    </div>
    <p>Use the same category to group steps under one filter.</p>
    <datalist id="ad-categories">{categories.map(c=><option key={c} value={c}/>)}</datalist>
    <datalist id="ad-targets">{['#contact','#work','#about','#experience','#knowledge','#education','#approach','#creative','#top'].map(c=><option key={c} value={c}/>)}</datalist>
    <div className="list step-list">
      {active.steps.map((step,i)=>{
        const expanded=current===i;
        const patch=(values:Partial<AdStep>)=>update({steps:active.steps.map((s,n)=>i===n?{...s,...values}:s)});
        const target='step-fields-'+i;
        return <section key={i} className="ad-step" id={'ad-step-'+i}>
          <div className="row step-row">
            <button className="step-summary" aria-expanded={expanded} aria-controls={target} onClick={()=>edit(expanded?null:i)}>
              <span>{String(i+1).padStart(2,'0')}</span>
              <span><small>{step.category||'Category'}</small>{step.title||'New step'}</span>
              <b>{expanded?'Done':'Edit'}</b>
            </button>
            <Position name={'Step '+(i+1)} count={active.steps.length} index={i} move={n=>{
              update({steps:moveItem(active.steps,i,n)});
              edit(null);
              requestAnimationFrame(()=>document.getElementById('ad-step-'+n)?.scrollIntoView({block:'nearest'}));
            }}/>
          </div>
          <div id={target} hidden={!expanded}>
            <div className="form">
              <label>Category<input list="ad-categories" maxLength={40} placeholder="Tracking" value={step.category} onChange={e=>patch({category:e.target.value})}/></label>
              <label>Step title<input maxLength={80} value={step.title} onChange={e=>patch({title:e.target.value})}/></label>
              <label className="wide">Description<textarea rows={3} maxLength={500} value={step.description} onChange={e=>patch({description:e.target.value})}/></label>
              <label>Button text (optional)<input maxLength={56} value={step.cta} onChange={e=>patch({cta:e.target.value})}/>
                <small>Leave blank to hide this button.</small></label>
              <label>Button link<input list="ad-targets" value={step.href} maxLength={1500} placeholder="#contact or https://" onChange={e=>patch({href:e.target.value})}/>
                <small>{step.cta.trim() && !workflowLink(step.href)?'Choose a section or enter a full https:// link.':'Choose a section or paste an https:// link.'}</small></label>
            </div>
            <div className="row spread">
              <button className="danger" disabled={active.steps.length===1} onClick={()=>{
                if(!confirm('Remove '+(step.title||'this step')+' from the draft?'))return;
                update({steps:active.steps.filter((_,n)=>n!==i)});edit(null);
              }}>Remove step</button>
              <button onClick={()=>edit(null)}>Done editing</button>
            </div>
          </div>
        </section>;
      })}
    </div>
  </div>;
}
