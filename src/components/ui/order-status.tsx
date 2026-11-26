import {SuccessIcon,NotificationIcon} from './animated-state-icons';
import {X} from 'lucide-react';
export function OrderStatus({status,label,size=24}:{status:string;label?:string;size?:number}){
 return <span className={'order-status state-'+status.toLowerCase()}>{status==='Cancelled'?<X size={size} aria-hidden/>:status==='New'?<NotificationIcon active size={size}/>:<SuccessIcon active={['Ready','Delivered'].includes(status)} size={size}/>}<span>{label??status}</span></span>;
}
