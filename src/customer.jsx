import React,{useState,useEffect,useRef} from 'react';
import {Button,Input,Field,Textarea,TabList,Tab,Card,Spinner,Switch,Dialog,DialogSurface,DialogBody,DialogTitle,DialogContent,DialogActions,MessageBar,MessageBarBody} from '@fluentui/react-components';
import {Plus,Minus,X,ShoppingBag,RotateCcw,Clock,Gift,Coffee,Milk,MilkOff,Wheat,Nut,Ban,CupSoda} from 'lucide-react';
import {AddToCartButton} from '@/components/ui/add-to-cart-button';
import {OrderStatus} from '@/components/ui/order-status';
import {StatusIcon} from '@/components/ui/status-icon';
import BellToggle from '@/components/ui/bell-toggle';
import {useShop} from './shop';

const words={
 en:{menu:'Menu',open:'Open for orders',paused:'Ordering paused',pauseMessage:'Ordering is paused. Please speak to the cafe team.',all:'All',loading:'Loading menu...',sold:'Sold out',add:'Add',remove:'Remove one',more:'Add one',view:'View order',yourOrder:'Your order',plate:'Plate number',plateNumber:'Numbers',plateLetters:'Letters',plateHint:'As shown on your plate, e.g. 12345 AB. We will bring your order to this car.',plateInvalid:'Enter the plate numbers (up to 5) and letters (1 to 3).',notes:'Notes (optional)',noteHint:'Anything else we should know',total:'Total',pay:'Order when parked outside. Pay directly with our team.',place:'Place order',sending:'Sending...',sent:'Order placed',empty:'Your order is empty. Add something from the menu.',close:'Close',removeSold:'Sold out. Please remove this item.',order:'Order',stay:'We will bring your order to your car.',updates:'Keep this page open for updates.',cancelled:'Your order was cancelled. Please speak to the cafe team.',cancelledSelf:'You cancelled this order.',back:'Back to menu',New:'Waiting for confirmation',Preparing:'Preparing',Accepted:'Preparing',Ready:'Ready',Delivered:'Delivered',Cancelled:'Cancelled',photo:'View photo',network:'Unable to connect. Please try again.',error:'Unable to place your order. Check the details and try again.',missing:'Please enter your plate number.',unavailable:'An item is no longer available. Please refresh the menu.',rate:'Too many attempts. Please try again later.',limit:'Maximum 50 items per order.',notFound:'Order not found. Please speak to the cafe team.',notify:'Notify me',notifyOn:"You'll be notified",notifyBlocked:'Notifications are blocked for this site in your browser settings. Keep this page open and you will hear a sound when your order changes.',notifyLimited:'This browser can only alert you while this page is open. Keep it open and you will hear a sound when your order changes.',
  again:'Order again',againHint:'Your last order',againAdd:'Add to order',againPartial:'Some items from your last order are no longer available.',addToOrder:'Add to order',inOrder:n=>n+' in order',
  stamps:'Stamp card',stampsCount:(n,m)=>`${n} of ${m} stamps`,stampsHint:m=>`Get a free item after every ${m} items.`,rewardReady:'You have a free item!',useReward:'Use my free item',rewardSaves:'The cheapest item in this order will be free.',reward:'Free item reward',earned:n=>n===1?'You earned 1 stamp with this order.':`You earned ${n} stamps with this order.`,
  ahead:n=>n===0?"You're next":n===1?'1 order ahead of you':`${n} orders ahead of you`,eta:n=>`about ${n} min`,
  cancelOrder:'Cancel order',cancelConfirm:'Cancel this order?',cancelBody:'We have not started preparing it yet.',keep:'Keep order',cancelFail:'Your order is already being prepared. Please speak to the cafe team.',stampsError:'Not enough stamps for a free item yet.',optionsError:'Please choose valid options.'},
 ar:{menu:'القائمة',open:'نستقبل الطلبات',paused:'الطلبات متوقفة مؤقتاً',pauseMessage:'استقبال الطلبات متوقف مؤقتاً. يرجى التواصل مع فريق المقهى.',all:'الكل',loading:'جاري تحميل القائمة...',sold:'غير متوفر',add:'إضافة',remove:'إزالة واحد من',more:'إضافة واحد من',view:'عرض الطلب',yourOrder:'طلبك',plate:'رقم اللوحة',plateNumber:'الأرقام',plateLetters:'الحروف',plateHint:'كما تظهر على لوحة سيارتك، مثل 12345 AB. سنوصل الطلب إلى هذه السيارة.',plateInvalid:'أدخل أرقام اللوحة (حتى ٥) والحروف (من ١ إلى ٣).',notes:'ملاحظات (اختياري)',noteHint:'أي تفاصيل أخرى تود إخبارنا بها',total:'الإجمالي',pay:'اطلب وأنت متوقف خارج المقهى. الدفع مباشرة مع فريقنا.',place:'إرسال الطلب',sending:'جاري الإرسال...',sent:'تم إرسال الطلب',empty:'طلبك فارغ. أضف منتجاً من القائمة.',close:'إغلاق',removeSold:'غير متوفر. يرجى حذفه من الطلب.',order:'طلب',stay:'سنوصل الطلب إلى سيارتك.',updates:'اترك هذه الصفحة مفتوحة لمتابعة حالة الطلب.',cancelled:'تم إلغاء طلبك. يرجى التواصل مع فريق المقهى.',cancelledSelf:'لقد ألغيت هذا الطلب.',back:'العودة إلى القائمة',New:'بانتظار التأكيد',Preparing:'قيد التحضير',Accepted:'قيد التحضير',Ready:'جاهز',Delivered:'تم التسليم',Cancelled:'ملغي',photo:'عرض الصورة',network:'تعذر الاتصال. يرجى المحاولة مجدداً.',error:'تعذر إرسال الطلب. تحقق من البيانات وحاول مجدداً.',missing:'يرجى إدخال رقم اللوحة.',unavailable:'أحد المنتجات لم يعد متوفراً. يرجى تحديث القائمة.',rate:'محاولات كثيرة. يرجى المحاولة لاحقاً.',limit:'الحد الأقصى ٥٠ منتجاً لكل طلب.',notFound:'الطلب غير موجود. يرجى التواصل مع فريق المقهى.',notify:'نبّهني',notifyOn:'سيتم تنبيهك',notifyBlocked:'الإشعارات محظورة لهذا الموقع في إعدادات المتصفح. اترك هذه الصفحة مفتوحة وستسمع صوتاً عند تغيّر حالة طلبك.',notifyLimited:'هذا المتصفح ينبهك فقط أثناء فتح هذه الصفحة. اتركها مفتوحة وستسمع صوتاً عند تغيّر حالة طلبك.',
  again:'اطلب مجدداً',againHint:'طلبك السابق',againAdd:'أضف إلى الطلب',againPartial:'بعض منتجات طلبك السابق لم تعد متوفرة.',addToOrder:'أضف إلى الطلب',inOrder:n=>n+' في الطلب',
  stamps:'بطاقة الأختام',stampsCount:(n,m)=>`${n} من ${m} أختام`,stampsHint:m=>`احصل على منتج مجاني بعد كل ${m} منتجات.`,rewardReady:'لديك منتج مجاني!',useReward:'استخدم منتجي المجاني',rewardSaves:'سيكون أرخص منتج في هذا الطلب مجاناً.',reward:'مكافأة منتج مجاني',earned:n=>n===1?'حصلت على ختم واحد مع هذا الطلب.':`حصلت على ${n} أختام مع هذا الطلب.`,
  ahead:n=>n===0?'طلبك التالي':n===1?'طلب واحد قبلك':`${n} طلبات قبلك`,eta:n=>`حوالي ${n} دقيقة`,
  cancelOrder:'إلغاء الطلب',cancelConfirm:'إلغاء هذا الطلب؟',cancelBody:'لم نبدأ بتحضيره بعد.',keep:'إبقاء الطلب',cancelFail:'طلبك قيد التحضير بالفعل. يرجى التواصل مع فريق المقهى.',stampsError:'لا توجد أختام كافية لمنتج مجاني بعد.',optionsError:'يرجى اختيار إضافات صحيحة.'}
};
const saved=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const persist=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};

// Cart lines are keyed by item + chosen options, so "Large, Oat" and "Regular" are separate lines.
const lineKey=(id,options={})=>id+'|'+Object.keys(options).sort().map(k=>k+'='+options[k]).join(',');
function loadCart(){
 const raw=saved('cafe-cart',{}),cart={};
 for(const [key,value] of Object.entries(raw)){
  if(typeof value==='number'){if(value>0)cart[lineKey(Number(key))]={id:Number(key),options:{},qty:value};} // older saved carts
  else if(value&&value.qty>0)cart[key]=value;
 }
 return cart;
}

// Omani plates use these Latin letters; accept the Arabic letters printed beside them too.
const ARABIC_LETTERS={'ا':'A','أ':'A','إ':'A','آ':'A','ب':'B','د':'D','ه':'H','ة':'H','ح':'J','ج':'J','ك':'K','م':'M','ر':'R','س':'S','ص':'S','ط':'T','و':'W','ي':'Y','ى':'Y'};
const ARABIC_DIGITS='٠١٢٣٤٥٦٧٨٩';
const cleanDigits=v=>v.replace(/[٠-٩]/g,d=>String(ARABIC_DIGITS.indexOf(d))).replace(/\D/g,'').slice(0,5);
const cleanLetters=v=>v.split('').map(c=>ARABIC_LETTERS[c]||c).join('').toUpperCase().replace(/[^A-Z]/g,'').slice(0,3);
const plateValid=(digits,letters)=>/^\d{1,5}$/.test(digits)&&/^[A-Z]{1,3}$/.test(letters);

export function ProductImage({src,alt,className}){
 const [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[src]);
 if(src&&!failed)return <img className={className} src={src} alt={alt} loading="lazy" onError={()=>setFailed(true)}/>;
 // Soft colour picked from the name so each item keeps the same placeholder.
 const hue=[...(alt||'')].reduce((h,c)=>(h*31+c.charCodeAt(0))%360,0);
 return <span className={'photo-fallback '+(className||'')} style={{background:`hsl(${hue} 45% 92%)`,color:`hsl(${hue} 35% 35%)`}} role="img" aria-label={alt}>
  <Coffee aria-hidden size={18}/><span className="photo-initial">{(alt||'?').trim().charAt(0).toUpperCase()}</span>
 </span>;
}

/** 0–3 sugar cubes stacked as a little pyramid. */
function SugarCubes({count}){
 if(!count)return <Ban size={22}/>;
 const cubes={1:[[8,12]],2:[[3,12],[13,12]],3:[[3,14],[13,14],[8,5]]}[Math.min(3,count)];
 return <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">{cubes.map(([x,y],i)=><rect key={i} x={x} y={y} width="8" height="8" rx="1.5"/>)}</svg>;
}
/** Icon for a drink option; known starter choices get specific icons, anything else a sensible default. */
function ChoiceIcon({group,choice,index}){
 const known={
  'milk:full':<Milk size={24}/>,'milk:oat':<Wheat size={24}/>,'milk:almond':<Nut size={24}/>,'milk:lactose-free':<MilkOff size={24}/>,
  'sugar:none':<Ban size={22}/>,'sugar:less':<SugarCubes count={1}/>,'sugar:normal':<SugarCubes count={2}/>,'sugar:extra':<SugarCubes count={3}/>,
 }[group+':'+choice];
 if(known)return known;
 if(group==='size')return <Coffee size={18+index*6}/>; // cups grow with each size
 if(group==='milk')return <Milk size={24}/>;
 if(group==='sugar')return <SugarCubes count={Math.min(3,index)}/>;
 return <CupSoda size={24}/>;
}

function StampCard({card,t,compact=false}){
 if(!card?.enabled)return null;
 const filled=Math.min(card.stamps,card.needed);
 return <div className={'stamp-card'+(compact?' compact':'')} aria-label={t.stampsCount(filled,card.needed)}>
  <div className="stamp-head"><Gift size={18} aria-hidden/><strong>{card.reward?t.rewardReady:t.stamps}</strong><span className="small muted">{t.stampsCount(filled,card.needed)}</span></div>
  <div className="stamps" aria-hidden>{Array.from({length:card.needed},(_,i)=><span key={i} className={i<filled?'stamp on':'stamp'}/>)}</div>
  {!compact&&!card.reward&&<p className="small muted">{t.stampsHint(card.needed)}</p>}
 </div>;
}

export default function Customer({api}){
 const {lang,shop}=useShop(),ar=lang==='ar',t=words[lang];
 const money=n=>new Intl.NumberFormat(ar?'ar-OM':'en-OM',{style:'currency',currency:'OMR'}).format(n/1000);
 const name=m=>ar?(m.name_ar||m.name):m.name;
 const desc=m=>ar?(m.description_ar||m.description):m.description;

 const [menu,setMenu]=useState([]),[groups,setGroups]=useState([]),[open,setOpen]=useState(true),[loading,setLoading]=useState(true),[error,setError]=useState(''),[network,setNetwork]=useState(false),[category,setCategory]=useState('All');
 const [cart,setCart]=useState(loadCart),[checkout,setCheckout]=useState(false),[phase,setPhase]=useState('idle'),[photo,setPhoto]=useState(null),[picking,setPicking]=useState(null);
 const savedPlate=saved('cafe-plate',{digits:'',letters:''});
 const [digits,setDigits]=useState(savedPlate.digits||''),[letters,setLetters]=useState(savedPlate.letters||''),[notes,setNotes]=useState('');
 const [card,setCard]=useState(null),[redeem,setRedeem]=useState(false),[lastOrder,setLastOrder]=useState(()=>saved('cafe-last-order',[]));
 const [tracking,setTracking]=useState(()=>saved('cafe-tracking',null)),[order,setOrder]=useState(null),[trackError,setTrackError]=useState(false),[confirmCancel,setConfirmCancel]=useState(false),[cancelBusy,setCancelBusy]=useState(false),[cancelError,setCancelError]=useState('');
 const [notify,setNotify]=useState(()=>!!tracking&&saved('cafe-notify',null)===tracking.token),[ringKey,setRingKey]=useState(0),[unseen,setUnseen]=useState(0),[visible,setVisible]=useState(()=>!document.hidden),[pushState,setPushState]=useState('');
 const lastStatus=useRef(null),audio=useRef(null);
 const plate=digits+' '+letters,plateOk=plateValid(digits,letters);

 // ---------- Notifications (bell, chime, Web Push) ----------
 useEffect(()=>{const onVis=()=>setVisible(!document.hidden);document.addEventListener('visibilitychange',onVis);return()=>document.removeEventListener('visibilitychange',onVis);},[]);
 useEffect(()=>{if(!unseen||!visible)return;const id=setTimeout(()=>setUnseen(0),5000);return()=>clearTimeout(id);},[unseen,visible]);
 useEffect(()=>{lastStatus.current=null;setUnseen(0);setNotify(!!tracking&&saved('cafe-notify',null)===tracking.token);},[tracking?.token]);
 function chime(){
  const ctx=audio.current;if(!ctx)return;ctx.resume?.();const now=ctx.currentTime;
  [[880,0],[1175,.18]].forEach(([f,at])=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,now+at);g.gain.linearRampToValueAtTime(.3,now+at+.02);g.gain.exponentialRampToValueAtTime(.001,now+at+.6);o.connect(g).connect(ctx.destination);o.start(now+at);o.stop(now+at+.65);});
 }
 const keyBytes=key=>{const raw=atob(key.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-key.length%4)%4));return Uint8Array.from(raw,c=>c.charCodeAt(0));};
 async function subscribePush(ask){
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)||!window.isSecureContext)return 'unsupported';
  let permission=Notification.permission;
  if(permission==='default'&&ask){try{permission=await Notification.requestPermission();}catch{}}
  if(permission!=='granted')return permission==='denied'?'blocked':'';
  try{
   const reg=await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;
   let sub=await reg.pushManager.getSubscription();
   if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes((await api('push_key')).key)});
   const json=sub.toJSON();
   await api('push_subscribe',{token:tracking.token,endpoint:json.endpoint,p256dh:json.keys.p256dh,auth:json.keys.auth,lang:ar?'ar':'en'});
   return 'ok';
  }catch{return 'unsupported';}
 }
 async function toggleNotify(on){
  setNotify(on);persist('cafe-notify',on?tracking?.token:null);
  if(!on){setPushState('');try{const sub=await (await navigator.serviceWorker?.getRegistration('./'))?.pushManager.getSubscription();if(sub)await api('push_unsubscribe',{token:tracking.token,endpoint:sub.endpoint});}catch{}return;}
  try{audio.current??=new (window.AudioContext||window.webkitAudioContext)();audio.current.resume?.();}catch{}
  setPushState(await subscribePush(true));
 }
 useEffect(()=>{if(notify&&tracking&&window.Notification?.permission==='granted')subscribePush(false).then(setPushState);},[tracking?.token]);
 useEffect(()=>{
  const status=order?.status;if(!status)return;
  const prev=lastStatus.current;lastStatus.current=status;
  if(!prev||prev===status||!notify||order.cancelled_by==='customer')return;
  setRingKey(k=>k+1);setUnseen(n=>n+1);chime();navigator.vibrate?.([200,100,200]);
  if(pushState!=='ok'&&document.hidden&&window.Notification?.permission==='granted'){
   const title=t.order+' #'+String(tracking.id).padStart(3,'0'),options={body:t[status],tag:'cafe-order-'+tracking.id};
   navigator.serviceWorker?.getRegistration('./').then(reg=>reg?reg.showNotification(title,options):new Notification(title,options)).catch(()=>{});
  }
 },[order?.status]);

 // ---------- Menu, cart and tracking data ----------
 const request=useRef(saved('cafe-request',null)),submitLock=useRef(false),successTimer=useRef(null);const busy=phase!=='idle';
 useEffect(()=>()=>clearTimeout(successTimer.current),[]);
 useEffect(()=>{
  let cancelled=false;
  async function refresh(){try{const data=await api('menu');if(!cancelled){setMenu(data.items);setGroups(data.options||[]);setOpen(data.open);setNetwork(false);}}catch{if(!cancelled)setNetwork(true);}finally{if(!cancelled)setLoading(false);}}
  refresh();const id=setInterval(refresh,20000);return()=>{cancelled=true;clearInterval(id);};
 },[]);
 useEffect(()=>persist('cafe-cart',cart),[cart]);
 useEffect(()=>{
  if(!tracking)return;let cancelled=false;
  async function update(){try{const data=await api('track',null,'&token='+encodeURIComponent(tracking.token));if(!cancelled){setOrder(data);setTrackError(false);}}catch{if(!cancelled)setTrackError(true);}}
  update();const id=setInterval(update,4000);
  const onPush=e=>{if(e.data?.type==='order-push')update();};navigator.serviceWorker?.addEventListener('message',onPush);
  return()=>{cancelled=true;clearInterval(id);navigator.serviceWorker?.removeEventListener('message',onPush);};
 },[tracking]);
 // Stamp card follows the plate being typed (debounced).
 const loyaltyOn=shop?.loyalty_enabled!==false;
 useEffect(()=>{
  if(!loyaltyOn||!plateOk){setCard(null);setRedeem(false);return;}
  let cancelled=false;const id=setTimeout(()=>api('loyalty',null,'&plate='+encodeURIComponent(plate)).then(c=>{if(!cancelled){setCard(c);if(!c.reward)setRedeem(false);}}).catch(()=>{}),400);
  return()=>{cancelled=true;clearTimeout(id);};
 },[plate,plateOk,loyaltyOn,tracking]);

 const byId=Object.fromEntries(menu.map(m=>[m.id,m]));
 const itemGroups=m=>(m?.options||[]).map(id=>groups.find(g=>g.id===id)).filter(Boolean);
 const fullOptions=(m,options={})=>Object.fromEntries(itemGroups(m).map(g=>[g.id,g.choices.some(c=>c.id===options[g.id])?options[g.id]:g.choices[0].id]));
 const unitPrice=(m,options)=>m.price+itemGroups(m).reduce((n,g)=>n+(g.choices.find(c=>c.id===options[g.id])?.price||0),0);
 const optionText=(m,options)=>itemGroups(m).map(g=>g.choices.find(c=>c.id===options[g.id])).filter(Boolean).map(c=>ar?(c.name_ar||c.name):c.name).join(ar?'، ':', ');
 const lines=Object.entries(cart).map(([key,l])=>({key,...l,item:byId[l.id]})).filter(l=>l.item&&l.qty>0);
 const total=lines.reduce((n,l)=>n+unitPrice(l.item,l.options)*l.qty,0),count=lines.reduce((n,l)=>n+l.qty,0);
 const discount=redeem&&card?.reward&&lines.length?Math.min(...lines.map(l=>unitPrice(l.item,l.options))):0;
 const countFor=id=>lines.filter(l=>l.id===id).reduce((n,l)=>n+l.qty,0);

 const resetRequest=()=>{request.current=null;persist('cafe-request',null);};
 function changeLine(key,change,line){
  if(busy)return;
  setCart(c=>{const cur=c[key]||line;if(!cur)return c;const qty=Math.min(20,Math.max(0,(c[key]?.qty||0)+change));const next={...c};if(qty)next[key]={id:cur.id,options:cur.options,qty};else delete next[key];return next;});
  resetRequest();
 }
 function addItem(m){if(itemGroups(m).length)setPicking({item:m,options:fullOptions(m),qty:1});else changeLine(lineKey(m.id),1,{id:m.id,options:{}});}
 function orderAgain(){
  const next={};let missing=false;
  for(const l of lastOrder){const m=byId[l.id];if(!m||!m.available){missing=true;continue;}const options=fullOptions(m,l.options);const key=lineKey(m.id,options);next[key]={id:m.id,options,qty:Math.min(20,(next[key]?.qty||0)+l.qty)};}
  if(!Object.keys(next).length){setError(t.againPartial);return;}
  setCart(next);resetRequest();setError(missing?t.againPartial:'');setCheckout(true);
 }
 function errorText(message){
  if(message.includes('plate'))return t.missing;if(message.includes('paused'))return t.pauseMessage;if(message.includes('stamps'))return t.stampsError;if(message.includes('options'))return t.optionsError;
  if(!ar)return message;
  if(message.includes('available'))return t.unavailable;if(message.includes('Too many'))return t.rate;if(message.includes('50 items'))return t.limit;return t.error;
 }
 async function submit(e){
  e.preventDefault();if(submitLock.current)return;
  if(!plateOk){setError(t.plateInvalid);return;}
  submitLock.current=true;setPhase('loading');setError('');
  try{
   const payload={plate,notes,redeem:!!discount,items:lines.map(l=>({id:l.id,quantity:l.qty,options:fullOptions(l.item,l.options)}))};
   const signature=JSON.stringify(payload);
   if(!request.current||request.current.signature!==signature){request.current={key:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2),signature};persist('cafe-request',request.current);}
   const result=await api('order',{...payload,key:request.current.key});
   const again=lines.map(l=>({id:l.id,options:l.options,qty:l.qty}));
   persist('cafe-tracking',result);persist('cafe-cart',{});persist('cafe-request',null);persist('cafe-plate',{digits,letters});persist('cafe-last-order',again);
   setPhase('added');
   successTimer.current=setTimeout(()=>{setTracking(result);setOrder(null);setCart({});setLastOrder(again);setRedeem(false);setNotes('');setCheckout(false);setPhase('idle');submitLock.current=false;request.current=null;},1000);
  }catch(e){setError(e.message);setPhase('idle');submitLock.current=false;}
 }
 async function cancelOrder(){
  setCancelBusy(true);setCancelError('');
  try{await api('cancel',{token:tracking.token});setConfirmCancel(false);setOrder(o=>({...o,status:'Cancelled',cancelled_by:'customer'}));}
  catch(e){setCancelError(e.message.includes('prepared')?t.cancelFail:t.network);}
  finally{setCancelBusy(false);}
 }

 const notice=text=><MessageBar intent="error"><MessageBarBody>{text}</MessageBarBody></MessageBar>;
 const qtyControls=(key,qty,line,m)=><div className="quantity">
  <Button disabled={busy} aria-label={t.remove+' '+name(m)} icon={<Minus size={16}/>} onClick={()=>changeLine(key,-1,line)}/>
  <span aria-live="polite">{qty}</span>
  <Button aria-label={t.more+' '+name(m)} icon={<Plus size={16}/>} disabled={busy||!open||!m.available||qty>=20} onClick={()=>changeLine(key,1,line)}/>
 </div>;

 // ---------- Tracking page ----------
 if(tracking){
  const finished=order&&['Delivered','Cancelled'].includes(order.status);
  return <main className="tracking">
   <p className="eyebrow">{t.yourOrder}</p>
   <h1>{t.order} <bdi>#{String(tracking.id).padStart(3,'0')}</bdi></h1>
   <p className="muted">{t.stay}</p>
   {trackError&&notice(t.network)}
   {!order?<Spinner label={t.loading}/>:<>
    <Card className="tracking-card">
     <OrderStatus status={order.status} label={t[order.status]} size={40}/>
     {order.eta!==undefined&&<p className="queue-line"><Clock size={18} aria-hidden/><span>{t.ahead(order.ahead)} · {t.eta(order.eta)}</span></p>}
     <p className="muted">{order.status==='Cancelled'?(order.cancelled_by==='customer'?t.cancelledSelf:t.cancelled):t.updates}</p>
     {!finished&&<div className="notify-row"><BellToggle offLabel={t.notify} onLabel={t.notifyOn} pressed={notify} onChange={toggleNotify} ringKey={ringKey} count={unseen} badge/></div>}
     {notify&&!finished&&['blocked','unsupported'].includes(pushState)&&<p className="small muted notify-hint">{pushState==='blocked'?t.notifyBlocked:t.notifyLimited}</p>}
     {order.status!=='Cancelled'&&<ol className="steps">{['New','Preparing','Ready','Delivered'].map((step,i)=><li key={step} className={['New','Preparing','Ready','Delivered'].indexOf(order.status==='Accepted'?'Preparing':order.status)>=i?'complete':''}><span>{i+1}</span>{t[step]}</li>)}</ol>}
     <div className="receipt">
      {order.items.map((m,i)=><div className="line receipt-line" key={i}><span>{m.quantity} × {name(m)}{m.options?.length>0&&<small className="option-text">{m.options.map(o=>ar?(o.name_ar||o.name):o.name).join(ar?'، ':', ')}</small>}</span><strong>{money(m.price*m.quantity)}</strong></div>)}
      {order.discount>0&&<div className="line reward-line"><span><Gift size={16} aria-hidden/> {t.reward}</span><strong>−{money(order.discount)}</strong></div>}
      <div className="line total"><strong>{t.total}</strong><strong>{money(order.total)}</strong></div>
     </div>
     {order.status==='Delivered'&&order.loyalty?.enabled&&<><p className="earned">{t.earned(order.item_count)}</p><StampCard card={order.loyalty} t={t} compact/></>}
    </Card>
    {order.status==='New'&&<Button appearance="subtle" className="cancel-order" onClick={()=>{setCancelError('');setConfirmCancel(true);}}>{t.cancelOrder}</Button>}
    {finished&&<Button appearance="primary" onClick={()=>{setTracking(null);setOrder(null);persist('cafe-tracking',null);}}>{t.back}</Button>}
   </>}
   <Dialog open={confirmCancel} onOpenChange={(_,d)=>{if(!cancelBusy)setConfirmCancel(d.open);}}><DialogSurface><DialogBody>
    <DialogTitle>{t.cancelConfirm}</DialogTitle>
    <DialogContent><p>{t.cancelBody}</p>{cancelError&&notice(cancelError)}</DialogContent>
    <DialogActions><Button disabled={cancelBusy} onClick={()=>setConfirmCancel(false)}>{t.keep}</Button><Button appearance="primary" className="danger-button" disabled={cancelBusy} onClick={cancelOrder}>{cancelBusy?t.sending:t.cancelOrder}</Button></DialogActions>
   </DialogBody></DialogSurface></Dialog>
  </main>;
 }

 // ---------- Menu page ----------
 const againLines=lastOrder.map(l=>({...l,item:byId[l.id]})).filter(l=>l.item);
 const pickPrice=picking?unitPrice(picking.item,picking.options):0;
 return <main className="customer-layout"><section className="menu-section">
  <div className="menu-heading"><h1>{t.menu}</h1><StatusIcon kind={open?'open':'paused'} label={open?t.open:t.paused}/></div>
  {network&&notice(t.network)}{error&&!checkout&&notice(errorText(error))}
  {!open&&<MessageBar intent="warning"><MessageBarBody>{t.pauseMessage}</MessageBarBody></MessageBar>}
  {!loading&&!count&&againLines.length>0&&<Card className="again-card">
   <div className="again-copy"><span className="eyebrow">{t.againHint}</span><p>{againLines.map(l=>l.qty+' × '+name(l.item)).join(ar?'، ':', ')}</p></div>
   <Button appearance="primary" icon={<RotateCcw size={16}/>} disabled={!open} onClick={orderAgain}>{t.again}</Button>
  </Card>}
  {!loading&&loyaltyOn&&card?.enabled&&savedPlate.digits&&<div className="menu-stamps"><StampCard card={card} t={t} compact/></div>}
  <TabList className="categories" selectedValue={category} onTabSelect={(_,d)=>setCategory(d.value)}>{['All',...new Set(menu.map(m=>m.category))].map(c=><Tab key={c} value={c}>{c==='All'?t.all:ar?(menu.find(m=>m.category===c)?.category_ar||c):c}</Tab>)}</TabList>
  {loading?<Spinner label={t.loading}/>:<div className="menu-list">{menu.filter(m=>category==='All'||m.category===category).map(m=>{
   const simpleKey=lineKey(m.id),inCart=countFor(m.id),hasOptions=itemGroups(m).length>0;
   return <article className="menu-row with-photo" key={m.id}>
    <button className="menu-photo-button" aria-label={t.photo+' '+name(m)} onClick={()=>setPhoto(m)}><ProductImage src={m.image} alt={name(m)} className="menu-photo"/></button>
    <div className="menu-copy"><h2>{name(m)}</h2><p>{desc(m)}</p><strong>{money(m.price)}</strong></div>
    <div className="menu-item-action">
     {!m.available?<StatusIcon kind="soldout" label={t.sold} showLabel/>
      :!hasOptions&&cart[simpleKey]?qtyControls(simpleKey,cart[simpleKey].qty,{id:m.id,options:{}},m)
      :<div className="add-stack"><Button aria-label={t.add+' '+name(m)} icon={<Plus size={16}/>} disabled={!open} onClick={()=>addItem(m)}>{t.add}</Button>{hasOptions&&inCart>0&&<span className="in-cart">{t.inOrder(inCart)}</span>}</div>}
    </div>
   </article>;
  })}</div>}
 </section>
 {count>0&&<div className="cart-dock"><Button appearance="primary" size="large" icon={<ShoppingBag size={20}/>} onClick={()=>setCheckout(true)}><span>{t.view} ({count})</span><strong>{money(total)}</strong></Button></div>}

 <Dialog open={!!picking} onOpenChange={(_,d)=>{if(!d.open)setPicking(null);}}><DialogSurface className="options-surface">{picking&&<DialogBody>
  <DialogTitle action={<Button appearance="subtle" aria-label={t.close} icon={<X size={20}/>} onClick={()=>setPicking(null)}/>}>{name(picking.item)}</DialogTitle>
  <DialogContent><div className="option-groups">{itemGroups(picking.item).map(g=><fieldset key={g.id} className="option-group">
   <legend>{ar?(g.name_ar||g.name):g.name}</legend>
   <div className="choice-tiles" role="radiogroup" aria-label={ar?(g.name_ar||g.name):g.name}>
    {g.choices.map((c,i)=>{const on=picking.options[g.id]===c.id;return <button key={c.id} type="button" role="radio" aria-checked={on} className={'choice-tile'+(on?' on':'')} onClick={()=>setPicking(p=>({...p,options:{...p.options,[g.id]:c.id}}))}>
     <span className="choice-icon" aria-hidden><ChoiceIcon group={g.id} choice={c.id} index={i}/></span>
     <span className="choice-name">{ar?(c.name_ar||c.name):c.name}</span>
     {c.price>0&&<span className="choice-price">+{money(c.price)}</span>}
    </button>;})}
   </div>
  </fieldset>)}</div></DialogContent>
  <DialogActions className="options-actions">
   <div className="quantity"><Button aria-label={t.remove+' '+name(picking.item)} icon={<Minus size={16}/>} disabled={picking.qty<=1} onClick={()=>setPicking(p=>({...p,qty:p.qty-1}))}/><span aria-live="polite">{picking.qty}</span><Button aria-label={t.more+' '+name(picking.item)} icon={<Plus size={16}/>} disabled={picking.qty>=20} onClick={()=>setPicking(p=>({...p,qty:p.qty+1}))}/></div>
   <Button appearance="primary" size="large" onClick={()=>{const key=lineKey(picking.item.id,picking.options);changeLine(key,picking.qty,{id:picking.item.id,options:picking.options});setPicking(null);}}>{t.addToOrder} · {money(pickPrice*picking.qty)}</Button>
  </DialogActions>
 </DialogBody>}</DialogSurface></Dialog>

 <Dialog open={checkout} onOpenChange={(_,d)=>{if(!busy)setCheckout(d.open);}}><DialogSurface className="checkout-surface"><form onSubmit={submit}><DialogBody>
  <DialogTitle action={<Button appearance="subtle" aria-label={t.close} icon={<X size={20}/>} disabled={busy} onClick={()=>setCheckout(false)}/>}>{t.yourOrder}</DialogTitle>
  <DialogContent>
   <div className="checkout-items">{lines.map(l=><div key={l.key} className="checkout-item">
    <div className="line"><span className="checkout-name"><strong>{name(l.item)}</strong>{Object.keys(l.options).length>0&&<small className="option-text">{optionText(l.item,fullOptions(l.item,l.options))}</small>}</span><span>{money(unitPrice(l.item,l.options)*l.qty)}</span></div>
    {qtyControls(l.key,l.qty,l,l.item)}
    {!l.item.available&&<span className="sold-out">{t.removeSold}</span>}
   </div>)}</div>
   {!count&&<p>{t.empty}</p>}
   <div className="form-stack">
    <Field label={t.plate} hint={t.plateHint} required validationMessage={error===t.plateInvalid?t.plateInvalid:undefined}>
     <div className="plate-fields" dir="ltr">
      <Input aria-label={t.plate+' – '+t.plateNumber} required disabled={busy} inputMode="numeric" autoComplete="off" placeholder="12345" value={digits} onChange={(_,d)=>{setDigits(cleanDigits(d.value));resetRequest();}}/>
      <Input aria-label={t.plate+' – '+t.plateLetters} required disabled={busy} autoComplete="off" autoCapitalize="characters" placeholder="AB" value={letters} onChange={(_,d)=>{setLetters(cleanLetters(d.value));resetRequest();}}/>
     </div>
    </Field>
    {loyaltyOn&&card?.enabled&&<div className="checkout-stamps">
     <StampCard card={card} t={t} compact/>
     {card.reward&&<Switch checked={redeem} disabled={busy} onChange={(_,d)=>{setRedeem(d.checked);resetRequest();}} label={<span>{t.useReward}<span className="small muted block">{t.rewardSaves}</span></span>}/>}
    </div>}
    <Field label={t.notes}><Textarea disabled={busy} maxLength={500} placeholder={t.noteHint} value={notes} onChange={(_,d)=>setNotes(d.value)}/></Field>
    {error&&error!==t.plateInvalid&&notice(errorText(error))}
    {discount>0&&<div className="line reward-line"><span><Gift size={16} aria-hidden/> {t.reward}</span><strong>−{money(discount)}</strong></div>}
    <div className="line total"><strong>{t.total}</strong><strong>{money(total-discount)}</strong></div>
    <p className="small muted">{t.pay}</p>
   </div>
  </DialogContent>
  <DialogActions className="checkout-submit"><AddToCartButton type="submit" className="place-order-button" phase={phase} label={t.place} loadingLabel={t.sending} addedLabel={t.sent} disabled={!open||!count||lines.some(l=>!l.item.available)}/></DialogActions>
 </DialogBody></form></DialogSurface></Dialog>

 <Dialog open={!!photo} onOpenChange={(_,d)=>{if(!d.open)setPhoto(null);}}><DialogSurface className="photo-dialog">{photo&&<DialogBody>
  <DialogTitle action={<Button appearance="subtle" aria-label={t.close} icon={<X size={20}/>} onClick={()=>setPhoto(null)}/>}>{name(photo)}</DialogTitle>
  <DialogContent><ProductImage src={photo.image} alt={name(photo)} className="expanded-photo"/><p>{desc(photo)}</p><strong>{money(photo.price)}</strong></DialogContent>
  <DialogActions><Button appearance="primary" disabled={!photo.available||!open||countFor(photo.id)>=20} onClick={()=>{const m=photo;setPhoto(null);addItem(m);}}>{photo.available?t.add:t.sold}</Button></DialogActions>
 </DialogBody>}</DialogSurface></Dialog>
 </main>;
}
