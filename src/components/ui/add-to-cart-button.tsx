"use client";
import {forwardRef,useEffect,useRef,useState,type ComponentPropsWithoutRef} from 'react';
import {cn} from '@/lib/utils';
import {Check,Loader2,ShoppingBag} from 'lucide-react';

type Phase='idle'|'loading'|'added';
export type AddToCartButtonProps=Readonly<{
 label?:string;loadingLabel?:string;addedLabel?:string;loadingMs?:number;resetMs?:number;
 /** Controlled phase for actual server requests; timers are only for the standalone demo. */
 phase?:Phase;
}&ComponentPropsWithoutRef<'button'>>;
const ICON_LAYER='absolute inset-0 grid place-items-center transition-opacity ease-out motion-reduce:transition-none';
const LABEL_LAYER='col-start-1 row-start-1 text-center transition-opacity ease-out motion-reduce:transition-none';
export const AddToCartButton=forwardRef<HTMLButtonElement,AddToCartButtonProps>(({
 className,label='Add to cart',loadingLabel='Adding...',addedLabel='Added to cart',loadingMs=1200,resetMs=1600,phase:controlledPhase,onClick,disabled,type='button',...props
},ref)=>{
 const [internalPhase,setPhase]=useState<Phase>('idle');
 const phase=controlledPhase??internalPhase;
 const timers=useRef<ReturnType<typeof setTimeout>[]>([]);
 const locked=useRef(false);
 useEffect(()=>()=>timers.current.forEach(id=>clearTimeout(id)),[]);
 const idle=phase==='idle',loading=phase==='loading',added=phase==='added';
 const fade=(visible:boolean)=>visible?'opacity-100 delay-200 duration-300':'opacity-0 duration-200';
 return <button {...props} ref={ref} type={type} data-slot="add-to-cart-button" data-phase={phase}
  aria-busy={loading||undefined} disabled={disabled||!idle} aria-disabled={disabled||!idle||undefined}
  onClick={event=>{
   if(disabled||!idle||locked.current){event.preventDefault();return;}
   onClick?.(event);if(event.defaultPrevented||controlledPhase!==undefined)return;
   locked.current=true;setPhase('loading');
   timers.current=[setTimeout(()=>setPhase('added'),loadingMs),setTimeout(()=>{setPhase('idle');locked.current=false;},loadingMs+resetMs)];
  }}
  className={cn('inline-flex h-12 min-w-44 items-center justify-center gap-2 rounded-xl px-5 font-sans text-sm font-semibold outline-none select-none',
   'transition-[background-color,box-shadow,color] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900',
   idle&&'cursor-pointer bg-neutral-800 text-white shadow-[0_1px_1px_rgba(0,0,0,0.35),0_3px_6px_rgba(0,0,0,0.28),0_8px_16px_rgba(0,0,0,0.22),inset_0_1px_2px_rgba(255,255,255,0.14),inset_0_-3px_6px_rgba(0,0,0,0.55)] hover:bg-neutral-700 active:bg-neutral-900',
   loading&&'cursor-default bg-neutral-900 text-neutral-300 shadow-[0_1px_2px_rgba(0,0,0,0.25),inset_0_2px_6px_rgba(0,0,0,0.55),inset_0_-1px_1px_rgba(255,255,255,0.06)]',
   added&&'cursor-default bg-emerald-600 text-white shadow-[0_1px_1px_rgba(0,0,0,0.2),0_3px_6px_rgba(0,0,0,0.18),0_8px_16px_rgba(0,0,0,0.14),inset_0_1px_2px_rgba(255,255,255,0.2),inset_0_-3px_6px_rgba(0,0,0,0.35)]',className)}>
  <span className="sr-only" aria-live="polite">{loading?loadingLabel:added?addedLabel:''}</span>
  <span className="relative size-4 shrink-0" aria-hidden="true">
   <span className={cn(ICON_LAYER,fade(idle))}><ShoppingBag size={15} strokeWidth={2}/></span>
   <span className={cn(ICON_LAYER,fade(loading))}><Loader2 size={15} strokeWidth={2.5} className="animate-spin motion-reduce:animate-none"/></span>
   <span className={cn(ICON_LAYER,fade(added))}><Check size={16} strokeWidth={2.5}/></span>
  </span>
  <span className="grid">{[[idle,label],[loading,loadingLabel],[added,addedLabel]].map(([visible,text],index)=><span key={index} aria-hidden={!visible} className={cn(LABEL_LAYER,fade(!!visible))}>{text}</span>)}</span>
 </button>;
});
AddToCartButton.displayName='AddToCartButton';
export default AddToCartButton;
