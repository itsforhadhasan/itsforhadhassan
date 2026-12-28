import { useEffect, useRef, useState, type ReactNode } from 'react';
import './project-flow.css';

export type Slide = { offset: number; number: number; select: () => void };
type Props = {
  count: number;
  paused: boolean;
  children: (index: number, slide: Slide) => ReactNode;
};

export function ProjectFlow({count, paused, children}: Props) {
  const [turn,setTurn] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const gesture = useRef<{x:number; y:number; id:number} | null>(null);
  const swiped = useRef(false);
  const radius = Math.min(2, Math.floor((count - 1) / 2));
  const move = (step:number) => setTurn(t => t + step);
  const wrap = (n:number) => ((n % count) + count) % count;

  useEffect(() => {
    const el = stage.current;
    if (!el || count < 2 || paused) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const hover = matchMedia('(hover: hover)');
    const timer = window.setInterval(() => {
      if (reduce.matches || document.hidden || el.matches(':active') || document.querySelector('dialog[open]') ||
          el.querySelector(':focus-visible') || (hover.matches && el.querySelector('.flow-card:hover'))) return;
      const box = el.getBoundingClientRect();
      if (box.top < innerHeight && box.bottom > 0) move(1);
    }, 4600);
    return () => clearInterval(timer);
  }, [count, paused, turn]);

  // Keys follow the card through the loop. The extra slot at each end fades
  // behind the visible cards instead of jumping across the entire stage.
  const buffer = count > 1 ? radius + 1 : 0;
  return <div className="project-flow" data-radius={radius} role="group" aria-roledescription="carousel"
    aria-labelledby="work-title"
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
          data-outside={outside} aria-hidden={offset !== 0} inert={outside}>
          {children(index, {offset, number: index + 1, select: () => move(offset)})}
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
