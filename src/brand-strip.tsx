import { useState } from 'react';
import './brand-strip.css';

// Keep the original marks local so the strip also works in offline previews.
const brands = [
  ['SinodTech', 'sinodtech.png'],
  ['Shahin Architects', 'shahin.png'],
  ['Adonis', 'adonis.webp'],
  ['Building Care Development Ltd.', 'building-care.jpg'],
  ['Mayfair Wellness Clinic', 'mayfair.png'],
  ['Amar Salon', 'amar-salon.svg'],
  ['Adonia Beauty and Bridal', 'adonia.png'],
  ['dotLaTeX', null],
  ['Adonis Chemical Industries', 'adonis-chemical.png'],
  ['Godrej Professional', 'godrej.png'],
  ['Sinoda', 'sinoda.svg'],
] as const;

// dotlatex.com uses an inline vector mark and a lowercase wordmark.
function DotLatex() {
  return <span className="dotlatex-mark" role="img" aria-label="dotLaTeX">
    <svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d="M20 1a19 19 0 1 0 0 38 19 19 0 1 0 0-38ZM9 10h6.5L24 30h-6.5ZM26.4 10a4.3 4.3 0 1 0 0 8.6 4.3 4.3 0 1 0 0-8.6Z"/>
    </svg>dotlatex
  </span>;
}

export function BrandStrip() {
  const [paused, setPaused] = useState(false);
  return <section id="brands" className="brand-strip" aria-labelledby="brand-title">
    <div className="brand-caption">
      <h2 id="brand-title" className="pf-mono">Brand showcase</h2>
      <button type="button" aria-controls="brand-track"
        aria-label={paused ? 'Play brand animation' : 'Pause brand animation'}
        onClick={() => setPaused(!paused)}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d={paused ? 'M4 2v12l10-6z' : 'M4 2h3v12H4zM9 2h3v12H9z'} />
        </svg>
      </button>
    </div>
    <div className="brand-window">
      <div id="brand-track" data-paused={paused}>
        {[false, true].map(copy =>
          <ul key={String(copy)} aria-hidden={copy} className="brand-row" role="list">
            {brands.map(([name, file]) =>
              <li key={name} data-mark={file?.split('.')[0]}>
                {file ? <img src={'./brands/' + file} alt={name} draggable={false} decoding="async" /> : <DotLatex />}
                {file === 'shahin.png' && <span aria-hidden="true">{name}</span>}
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  </section>;
}
