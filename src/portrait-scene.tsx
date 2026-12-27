import { useEffect, useRef, useState } from 'react';

import {defaultSlides} from './portfolio';
import { PastelGrid } from './pastel-grid';

const slideIntervalMs = 2000;

// Use a clip only for the built-in portrait. Replacement photos have their own frame.
const outline = `M72 1254 Q74 1110 89 1068 L135 922 Q174 806 229 783
  Q290 750 365 722 L465 677 L491 641 L491 598 Q476 572 469 537
  Q435 548 442 506 L446 483 Q429 471 426 451 L410 443 405 427 383 419 392 416
  Q384 398 380 394 L373 389 372 367 367 357 367 344 361 347 365 334 362 329
  366 328 363 315 368 317 Q358 292 379 284 L384 278 389 280 386 260 396 268
  408 243 416 231 413 227 420 220 416 213 427 213 Q410 182 446 171 L450 162
  468 156 476 144 481 154 500 143 495 141 508 144 508 139 516 141 536 143
  Q552 105 586 112 Q617 113 628 142 L640 147 Q672 123 697 152 L715 148 734 155
  749 164 Q766 166 777 197 L803 219 807 238 Q845 267 827 315 L836 336 831 359
  839 372 828 374 Q831 410 815 440 L801 452 Q800 470 778 491 L778 515
  Q790 541 768 536 Q757 570 739 600 L740 637 771 677 Q856 721 955 759
  Q1031 784 1067 869 Q1139 1018 1155 1254Z`;

type PortraitProps = { photo:string|null; original:boolean; name:string; headline:string; extraSlides?:string[] };

function titleLines(text:string) {
  const rows=text.trim().split(/\n+/);
  if(rows.length>1) return [rows[0],rows.slice(1).join(' ')];
  const words=text.trim().split(/\s+/);
  const mid=Math.ceil(words.length/2);
  return [words.slice(0,mid).join(' '),words.slice(mid).join(' ')];
}

export function PortraitScene({photo, original, name, headline, extraSlides=defaultSlides}:PortraitProps) {
  const slides=[titleLines(headline),...extraSlides.filter(s=>s.trim()).map(titleLines)];
  const [current,setCurrent]=useState(0);
  const [paused,setPaused]=useState(false);
  const [visible,setVisible]=useState(!document.hidden);
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [failed,setFailed]=useState<string>();
  const count=slides.length;
  const active=current%count;
  const area=useRef<HTMLDivElement>(null);
  const running=visible && !paused && !reduced;
  useEffect(()=>{
    const scene=area.current;
    if(!scene) return;
    let onScreen=true;
    const sync=()=>setVisible(onScreen && !document.hidden);
    const observer=new IntersectionObserver(([entry])=>{
      onScreen=entry.isIntersecting;
      sync();
    });
    observer.observe(scene);
    document.addEventListener('visibilitychange',sync);
    return ()=>{
      observer.disconnect();
      document.removeEventListener('visibilitychange',sync);
    };
  },[]);
  useEffect(()=>{
    const pref=matchMedia('(prefers-reduced-motion: reduce)');
    const change=()=>setReduced(pref.matches);
    pref.addEventListener('change',change);
    return ()=>pref.removeEventListener('change',change);
  },[]);
  useEffect(()=>{
    if(!running || count===1) return;
    const timer=window.setInterval(()=>setCurrent(i=>(i+1)%count),slideIntervalMs);
    return ()=>clearInterval(timer);
  },[running,count]);

  const show=photo && photo!==failed;
  return <>
  <PastelGrid scene={area} paused={!running} />
  <div ref={area} className="scene" data-photo={!!show}>
    <div className="specialties" role="group" aria-label="Areas of work">
      {slides.map(([solid,line],i)=><div key={i} className="specialty" data-active={active===i} aria-hidden={current!==i}>
        {[solid,line].map((words,index)=><span key={index}
          style={{fontSize:`min(1em,${Math.min(19,149/Math.max(words.length,1))}cqw)`}}>
          {words}
        </span>)}
      </div>)}
    </div>
    {show && (original ?
      <svg className="scene-person" viewBox="58 88 1112 1166" role="img" aria-label={name}>
        <defs><clipPath id="frame"><path d={outline}/></clipPath></defs>
        <image href={photo} width="1254" height="1254" clipPath="url(#frame)" onError={()=>setFailed(photo)}/>
      </svg> :
      <img className="scene-person custom-portrait" src={photo} alt={name} onError={()=>setFailed(photo)}/>)}
    {(count>1 || !reduced) && <div className="scene-controls" role="group" aria-label="Choose a specialty">
      {count>1 && slides.map((lines,i)=><button type="button" key={i} className="slide-dot" aria-label={lines.join(' ')}
        aria-pressed={active===i} onClick={()=>{setCurrent(i);setPaused(true)}}/>)}
      {!reduced && <button type="button" className="motion-control" aria-label={paused?'Resume animation':'Pause animation'} onClick={()=>setPaused(!paused)}>
        <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><path d={paused?'M3 1L15 8 3 15Z':'M3 2H6V14H3ZM10 2H13V14H10Z'}/></svg>
      </button>}
    </div>}
  </div>
  </>;
}
