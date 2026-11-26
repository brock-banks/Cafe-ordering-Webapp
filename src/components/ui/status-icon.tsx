import {Wifi,WifiOff,Store,CirclePause,CircleCheck,Ban,type LucideIcon} from 'lucide-react';

type Kind='connected'|'disconnected'|'open'|'paused'|'available'|'soldout';
const ICONS:Record<Kind,{icon:LucideIcon;tone:string}>={
 connected:{icon:Wifi,tone:'success'},
 disconnected:{icon:WifiOff,tone:'danger'},
 open:{icon:Store,tone:'success'},
 paused:{icon:CirclePause,tone:'warning'},
 available:{icon:CircleCheck,tone:'success'},
 soldout:{icon:Ban,tone:'subtle'},
};

/** Icon status chip; the label is a tooltip and screen-reader text, or visible text with showLabel. */
export function StatusIcon({kind,label,size=18,showLabel=false}:{kind:Kind;label:string;size?:number;showLabel?:boolean}){
 const {icon:Icon,tone}=ICONS[kind];
 if(showLabel)return <span className={'status-pill tone-'+tone}><Icon size={size-2} strokeWidth={2} aria-hidden/>{label}</span>;
 return <span className={'status-icon tone-'+tone} title={label} role="img" aria-label={label}><Icon size={size} strokeWidth={2} aria-hidden/></span>;
}
