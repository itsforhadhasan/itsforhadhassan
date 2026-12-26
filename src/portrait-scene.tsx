import { useState } from 'react';

// Decorative silhouette based on the public-domain Natural Earth country outline.
// https://github.com/johan/world.geo.json/blob/master/countries/BGD.geo.json
const country = `M383 55 393 65 392 71 405 78 414 89 422 87 423 77 438 92 447 91 446 100 456 96 458 104 
  455 114 462 125 461 135 472 141 487 139 499 143 513 141 525 145 537 142 548 144 558 140 569 146 
  588 145 584 153 596 154 595 161 589 166 586 177 576 180 572 188 574 194 566 192 563 199 553 197 
  550 206 543 201 538 206 536 218 532 224 527 240 537 251 540 245 548 253 555 267 561 264 559 250 
  564 237 563 224 569 231 573 221 577 221 586 253 595 284 602 303 605 324 612 350 611 375 600 369 
  596 355 588 352 590 379 595 407 585 396 581 375 573 363 569 338 558 314 552 295 536 280 525 278 
  512 283 504 276 498 275 489 259 485 268 489 282 499 299 498 311 487 296 484 286 485 301 491 312 
  478 322 474 313 472 325 467 327 463 309 462 329 454 335 451 328 452 316 448 330 442 323 439 330 
  435 324 434 329 429 320 423 325 419 311 418 321 411 309 408 297 409 284 402 275 407 271 403 260 
  405 252 396 233 399 227 397 217 387 205 393 202 387 198 383 198 388 191 379 190 371 183 359 178 
  363 168 371 163 375 151 386 158 397 153 392 146 401 140 397 136 408 131 396 125 388 127 383 120 
  375 118 373 108 365 106 371 96 386 89 382 84 387 79 381 70Z M516 306l7 8-5 6-5-12Z M535 292l5 8-6 2Z`;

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

// This stays outside the animated portrait, including during scrolling and pointer movement.
export function BangladeshBackdrop({location}:{location:string}) {
  return <div className="bangladesh-backdrop" aria-hidden="true">
    <svg viewBox="353 48 266 366" focusable="false">
      <defs>
        <pattern id="map-dots" width="3" height="3" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r=".87" fill="currentColor"/>
        </pattern>
      </defs>
      <path d={country} fill="currentColor" opacity=".036"/>
      <path d={country} fill="url(#map-dots)" stroke="currentColor"
        strokeWidth=".65" strokeLinejoin="round" opacity=".22"/>
      {/\bdhaka\b/i.test(location) && <g className="capital" transform="translate(487 223)">
        <circle r="6.5" fill="currentColor" opacity=".16"/>
        <circle r="3.1" fill="currentColor" stroke="white" strokeWidth="1.25"/>
      </g>}
    </svg>
  </div>;
}

const chart = 'M398 422H461L497 367 536 389 582 299 637 241';
function Network() {
  return <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <g className="traces" strokeWidth="1.6">
      <path pathLength="1" d="M106 186V232L158 284H206 M69 215V259L125 315H185 M141 208V228L175 262H211"/>
      {[ [106,186],[69,215],[141,208] ].map(([cx,cy])=>
        <circle key={cx} cx={cx} cy={cy} r="4.5" fill="var(--canvas)"/>)}
    </g>
    <path className="signal" pathLength="100" strokeWidth="4" d="M106 186V232L158 284H260L398 422H461"/>
    <g className="code" strokeWidth="3.5">
      <path d="M93 120 74 136 93 152 M120 120 139 136 120 152 M113 114 100 158"/>
      <path className="cursor" d="M147 154H162"/>
    </g>
    <g className="growth">
      <g fill="url(#columns)" stroke="none">{[95,142,122,211,270].map((h,i)=>
        <rect key={h} x={451+i*43} y={547-h} width="24" height={h} rx="3"/>)}</g>
      <path d={chart} strokeWidth="1.5" opacity=".26"/>
      <path className="trend" strokeWidth="3.4" pathLength="1" d={chart}/>
      <path className="arrow-tip" d="M613 241H637V265" strokeWidth="3.4"/>
      <g fill="var(--canvas)" strokeWidth="2.5">
        <circle cx="461" cy="422" r="5"/><circle cx="497" cy="367" r="5"/>
        <circle cx="536" cy="389" r="5"/><circle cx="582" cy="299" r="5"/>
      </g>
    </g>
    <g className="clients">
      <path className="client-link" strokeWidth="1.6" d="M539 204H582V294"/>
      <path className="client-signal" pathLength="100" strokeWidth="3.5" d="M582 294V204H539V105"/>
      <path className="connections" pathLength="1" strokeWidth="1.6" d="M470 160L539 105 606 157 M539 105V204"/>
      {[ [470,160],[606,157],[539,105] ].map(([x,y],index)=>
        <g key={x} transform={`translate(${x} ${y}) scale(${index===2?1.22:.88})`}>
          <g className="client">
            <circle r="24" strokeWidth="1.6" fill="var(--canvas)"/>
            <g strokeWidth="2.2"><circle cy="-5" r="5.5"/><path d="M-11 11a11 9 0 0 1 22 0"/></g>
          </g>
        </g>)}
      <circle cx="539" cy="204" r="4" fill="currentColor"/>
    </g>
  </g>;
}

type PortraitProps = { photo:string|null; original:boolean; name:string };
export function PortraitScene({photo, original, name}:PortraitProps) {
  const [paused,setPaused]=useState(false);
  const [failed,setFailed]=useState<string>();
  const show=photo && photo!==failed;
  return <div className="scene" data-paused={paused} data-photo={!!show}
    onPointerMove={event=>{
      if(paused || event.pointerType!=='mouse')return;
      const node=event.currentTarget,box=node.getBoundingClientRect();
      node.style.setProperty('--drift-x', ((event.clientX-box.left)/box.width-.5)*12+'px');
      node.style.setProperty('--drift-y', ((event.clientY-box.top)/box.height-.5)*10+'px');
    }}
    onPointerLeave={event=>{
      event.currentTarget.style.removeProperty('--drift-x');
      event.currentTarget.style.removeProperty('--drift-y');
    }}>
    <svg viewBox="0 0 660 600" className="scene-canvas" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="columns" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".25"/>
          <stop offset="1" stopColor="currentColor" stopOpacity=".01"/>
        </linearGradient>
        <mask id="reveal" maskUnits="userSpaceOnUse" x="0" y="0" width="660" height="600">
          {Array.from({length:64},(_,i)=>{
            const x=i%8,y=Math.floor(i/8);
            return <rect key={i} x={x*83} y={y*75} width="84" height="76" fill="white"
              style={{animationDelay:(.32 + .044*(7-y) + .05*((x*3+y)%5))+'s'}}/>;
          })}
        </mask>
      </defs>
      {show && <g className="disc">
        <circle cx="265" cy="364" r="205" fill="none" stroke="currentColor" strokeOpacity=".32" strokeDasharray="3 6"/>
        <circle cx="265" cy="364" r="189" fill="currentColor" opacity=".09" stroke="currentColor"/>
      </g>}
      <Network/>
    </svg>
    {show && <svg viewBox="0 0 660 600" className="scene-person" role="img" aria-label={name}>
      <defs>
        <clipPath id="frame"><path d={outline}/></clipPath>
        <clipPath id="custom"><rect x="90" y="122" width="355" height="478" rx="177.5"/></clipPath>
      </defs>
      <g mask="url(#reveal)">
        {original ? <g transform="translate(-19 37) scale(.45)">
          <image href={photo} width="1254" height="1254" clipPath="url(#frame)" onError={()=>setFailed(photo)}/>
        </g> : <image href={photo} x="90" y="122" width="355" height="478" preserveAspectRatio="xMidYMid slice" clipPath="url(#custom)" onError={()=>setFailed(photo)}/>}
      </g>
    </svg>}
    <button type="button" className="motion-control" aria-label={paused?'Resume animation':'Pause animation'} onClick={()=>setPaused(!paused)}>
      <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d={paused?'M3 1L15 8 3 15Z':'M3 2H6V14H3ZM10 2H13V14H10Z'}/></svg>
    </button>
  </div>;
}
