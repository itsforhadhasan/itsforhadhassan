import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import './project-flow.css';

export type Slide = { offset: number; number: number; select: () => void };
type Props = {
  count: number;
  paused: boolean;
  children: (index: number, slide: Slide) => ReactNode;
};
type Navigation = { from:number; to:number; elapsed:number };
const stepTime = 4000;

export function ProjectFlow({count, paused, children}: Props) {
  const [turn,setTurn] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const position = useRef(0);
  const navigation = useRef<Navigation | null>(null);
  const hovering = useRef(false);
  const gesture = useRef<{x:number; y:number; id:number} | null>(null);
  const swiped = useRef(false);
  const radius = Math.min(2, Math.floor((count - 1) / 2));
  const move = (step:number, select = false) => {
    const base = select ? turn : navigation.current?.to ?? turn;
    navigation.current = {from:position.current, to:base + step, elapsed:0};
  };
  const wrap = (n:number) => ((n % count) + count) % count;

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    if (count < 2) {
      navigation.current = null;
      position.current = Math.round(position.current);
      el.style.removeProperty('--shift');
      return;
    }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, previous = 0;
    const tick = (now:number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(50, now - previous);
      previous = now;
      const nav = navigation.current;
      const start = position.current;
      let next: number;
      if (nav) {
        // Explicit navigation still works during hover and manual pause.
        nav.elapsed += dt;
        const t = reduce.matches ? 1 : Math.min(1, nav.elapsed / 540);
        next = nav.from + (nav.to - nav.from) * (1 - (1 - t) ** 3);
        if (t === 1) navigation.current = null;
      } else {
        if (paused || hovering.current || reduce.matches || document.hidden || el.matches(':active') ||
            el.querySelector(':focus-visible') || document.querySelector('dialog[open]')) return;
        // Slow down at the front for readability without stopping between cards.
        const speed = .46 + 1.65 * Math.sin(Math.PI * start) ** 2;
        next = start + dt * speed / stepTime;
      }
      position.current = next;
      const center = Math.round(next);
      // Recycle the hidden end card and update the fractional offset in one paint.
      if (center !== Math.round(start)) flushSync(() => setTurn(center));
      el.style.setProperty('--shift', String(next - center));
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) {
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [count, paused]);

  // Keys follow the card through the loop. The extra slot at each end fades
  // behind the visible cards instead of jumping across the entire stage.
  const buffer = count > 1 ? radius + 1 : 0;
  return <div className="project-flow" data-radius={radius} role="group" aria-roledescription="carousel"
    aria-labelledby="work-title"
    onPointerEnter={event => { if (event.pointerType === 'mouse') hovering.current = true; }}
    onPointerLeave={event => { if (event.pointerType === 'mouse') hovering.current = false; }}
    onKeyDown={event => {
      if (count < 2 || event.target instanceof Element && event.target.closest('dialog')) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const step = event.key === 'ArrowLeft' ? -1 : 1;
      if (stage.current?.contains(document.activeElement)) {
        event.currentTarget.querySelector<HTMLButtonElement>(step > 0 ? '.flow-next' : '.flow-prev')?.focus({preventScroll:true});
      }
      move(step);
    }}>
    {count > 1 && <button className="flow-nav flow-prev" type="button" aria-label="Previous project"
      onClick={() => move(-1)}><Chevron /></button>}
    <div className="flow-stage" ref={stage}
      onPointerDown={event => {
        swiped.current = false;
        if (!event.isPrimary || event.button !== 0 || count < 2 || (event.target as Element).closest('dialog')) return;
        gesture.current = { x:event.clientX, y:event.clientY, id:event.pointerId };
      }}
      onPointerCancel={() => { gesture.current = null; }}
      onPointerUp={event => {
        const start = gesture.current;
        gesture.current = null;
        if (!start || start.id !== event.pointerId) return;
        const dx = event.clientX - start.x;
        if (Math.abs(dx) < Math.max(34, Math.abs(event.clientY - start.y) * 1.4)) return;
        swiped.current = true;
        move(dx < 0 ? 1 : -1);
      }}
      onClickCapture={event => {
        if (swiped.current && event.detail > 0) {
          event.preventDefault();
          event.stopPropagation();
          swiped.current = false;
        }
      }}>
      {Array.from({length: 2 * buffer + 1}, (_,i) => {
        const offset = i - buffer;
        const index = wrap(turn + offset);
        const outside = Math.abs(offset) > radius;
        return <div key={turn + offset} className="flow-slot" data-pos={offset}
          style={{'--slot':offset} as CSSProperties}
          data-outside={outside} aria-hidden={offset !== 0} inert={outside}>
          {children(index, {offset, number: index + 1, select: () => move(offset, true)})}
        </div>;
      })}
    </div>
    {count > 1 && <button className="flow-nav flow-next" type="button" aria-label="Next project"
      onClick={() => move(1)}><Chevron /></button>}
  </div>;
}

function Chevron() {
  return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="m9 5 7 7-7 7" />
  </svg>;
}
