import {useEffect,useRef,useState,type CSSProperties} from 'react';
import './bell-toggle.css';

export type BellToggleProps={
 offLabel?:string;onLabel?:string;
 color?:string;background?:string;onColor?:string;onBackground?:string;
 size?:'sm'|'md'|'lg';radius?:number;
 ringAmplitude?:number;ringPasses?:number;ringDecay?:number;ringDuration?:number;ringPivot?:number;
 crossfadeMs?:number;revealBounce?:number;
 count?:number;badge?:boolean;badgeColor?:string;waves?:boolean;clapper?:boolean;
 pressed?:boolean;defaultPressed?:boolean;onChange?:(pressed:boolean)=>void;disabled?:boolean;
 /** Change this value to ring the bell without toggling (e.g. on a new notification). */
 ringKey?:unknown;className?:string;
};
const SIZES={sm:{h:36,fs:12.5,icon:14,px:15,gap:8},md:{h:44,fs:13.5,icon:16,px:19,gap:9},lg:{h:52,fs:15,icon:18,px:22,gap:10}};

export default function BellToggle({
 offLabel='Notify me',onLabel="You'll be notified",color='#f5f5f5',background='#27272a',onColor='#18181b',onBackground='#f5f5f5',
 size='md',radius=22,ringAmplitude=17,ringPasses=5,ringDecay=1,ringDuration=820,ringPivot=16,crossfadeMs=200,revealBounce=0,
 count=0,badge=false,badgeColor='#ef4444',waves=true,clapper=false,pressed,defaultPressed=false,onChange,disabled=false,ringKey,className,
}:BellToggleProps){
 const [inner,setInner]=useState(defaultPressed);
 const on=pressed??inner;
 const [down,setDown]=useState(false);
 const glyph=useRef<HTMLSpanElement>(null),clap=useRef<HTMLSpanElement>(null),left=useRef<SVGSVGElement>(null),right=useRef<SVGSVGElement>(null);
 const first=useRef(true);

 function ring(){
  if(typeof window==='undefined'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const frames:Keyframe[]=[{transform:'rotate(0deg)'}];
  for(let i=0;i<ringPasses;i++){const a=ringAmplitude*Math.pow(1-i/ringPasses,ringDecay);frames.push({transform:`rotate(${i%2?-a:a}deg)`});}
  frames.push({transform:'rotate(0deg)'});
  const opts={duration:ringDuration,easing:'ease-out'};
  glyph.current?.animate(frames,opts);
  clap.current?.animate(frames.map(f=>({transform:String(f.transform).replace(/(-?[\d.]+)deg/,(_,d)=>`translateX(${-Number(d)/8}px) rotate(${-Number(d)/2}deg)`)})),opts);
  if(waves)for(const [el,dir] of [[left.current,-1],[right.current,1]] as const)el?.animate([
   {opacity:0,transform:'scale(.6) translateX(0)'},{opacity:.9,transform:`scale(1) translateX(${dir*2}px)`,offset:.3},{opacity:0,transform:`scale(1.15) translateX(${dir*5}px)`}
  ],{duration:ringDuration*.9,easing:'ease-out'});
 }
 useEffect(()=>{if(first.current){first.current=false;return;}ring();},[ringKey]);

 const s=SIZES[size];
 const style={'--bt-color':color,'--bt-bg':background,'--bt-on-color':onColor,'--bt-on-bg':onBackground,'--bt-badge':badgeColor,'--bt-radius':radius+'px','--bt-fade':crossfadeMs+'ms','--bt-pivot':ringPivot+'%','--bt-h':s.h+'px','--bt-fs':s.fs+'px','--bt-icon':s.icon+'px','--bt-px':s.px+'px','--bt-gap':s.gap+'px'} as CSSProperties;
 const shown=badge&&on&&count>0;
 return <span className={'bell-toggle'+(className?' '+className:'')} style={style} data-on={String(on)} data-pressed={down||undefined} data-disabled={disabled||undefined}>
  <button type="button" className="bell-toggle__button" aria-pressed={on} disabled={disabled}
   onPointerDown={()=>setDown(true)} onPointerUp={()=>setDown(false)} onPointerLeave={()=>setDown(false)} onPointerCancel={()=>setDown(false)}
   onClick={()=>{const next=!on;if(pressed===undefined)setInner(next);if(next)ring();onChange?.(next);}}>
   <span className="bell-toggle__bell" aria-hidden="true">
    {waves&&<svg ref={left} className="bell-toggle__wave bell-toggle__wave--left" viewBox="0 0 14 14"><path d="M10 3a6 6 0 0 0 0 8M7 5a3 3 0 0 0 0 4"/></svg>}
    <span ref={glyph} className="bell-toggle__glyph"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>{!clapper&&<path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>}</svg></span>
    {clapper&&<span ref={clap} className="bell-toggle__clapper"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg></span>}
    {waves&&<svg ref={right} className="bell-toggle__wave bell-toggle__wave--right" viewBox="0 0 14 14"><path d="M4 3a6 6 0 0 1 0 8M7 5a3 3 0 0 1 0 4"/></svg>}
    {badge&&<span className="bell-toggle__badge" data-show={shown||undefined}>{shown&&<span key={count} className="bell-toggle__digit">{count>9?'9+':count}</span>}</span>}
   </span>
   <span className="bell-toggle__say" style={revealBounce?{transition:`transform ${crossfadeMs}ms cubic-bezier(.34,${1+revealBounce},.64,1)`}:undefined}>
    <span className="bell-toggle__face bell-toggle__face--off" aria-hidden={on}>{offLabel}</span>
    <span className="bell-toggle__face bell-toggle__face--on" aria-hidden={!on}>{onLabel}</span>
   </span>
  </button>
 </span>;
}
