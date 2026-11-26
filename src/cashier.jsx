import React,{useEffect,useState,useRef} from 'react';
import {Button,Input,Field,TabList,Tab,Card,Spinner,Switch,Checkbox,Dialog,DialogSurface,DialogBody,DialogTitle,DialogContent,DialogActions,MessageBar,MessageBarBody,Menu,MenuTrigger,MenuPopover,MenuList,MenuItem,Slider} from '@fluentui/react-components';
import {Add20Regular,Receipt24Regular,QrCode24Regular,BoardRegular,HistoryRegular,FoodRegular,BuildingShopRegular,QrCodeRegular,Speaker2Regular,SignOutRegular} from '@fluentui/react-icons';
import {BellRing,Gift,Clock,ChevronRight} from 'lucide-react';
import QRCode from 'qrcode';
import {api,setCsrf,getCsrf} from './api';
import {ShopManagement,ImageField} from './shop';
import {OrderStatus} from '@/components/ui/order-status';
import {StatusIcon} from '@/components/ui/status-icon';
import {VolumeIcon} from '@/components/ui/animated-state-icons';
import {createOrderAlert} from './order-alert.js';

const money=n=>(n/1000).toFixed(3)+' OMR';
const UNDO_MS=5000;
const readSaved=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
const minutesSince=(iso,now)=>Math.max(0,Math.floor((now-new Date(iso))/60000));
const nextStep=status=>status==='New'?{status:'Preparing',label:'Accept order',done:'accepted'}:['Accepted','Preparing'].includes(status)?{status:'Ready',label:'Mark ready',done:'marked ready'}:{status:'Delivered',label:'Mark delivered',done:'marked delivered'};
const VIEWS=[['orders','Orders',BoardRegular],['history','History',HistoryRegular],['menu','Menu',FoodRegular],['shop','Shop',BuildingShopRegular],['qr','QR code',QrCodeRegular]];
const TITLES={orders:'Orders',history:'Recent history',menu:'Menu management',shop:'Shop management',qr:'Shared QR code'};

function ErrorNotice({error}){return error?<MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>:null;}

/** On touch screens, swiping a card to the right runs its main action (which can still be undone). */
function SwipeCard({onSwipe,label,disabled,children}){
 const start=useRef(null),[dx,setDx]=useState(0),THRESHOLD=110;
 const down=e=>{if(disabled||e.pointerType==='mouse'||e.target.closest('button,a,input'))return;start.current={x:e.clientX,y:e.clientY,locked:false};};
 const move=e=>{
  const s=start.current;if(!s)return;const x=e.clientX-s.x,y=e.clientY-s.y;
  if(!s.locked){if(Math.abs(y)>10&&Math.abs(y)>Math.abs(x)){start.current=null;return;}if(Math.abs(x)>10){s.locked=true;e.currentTarget.setPointerCapture?.(e.pointerId);}}
  if(s.locked)setDx(Math.max(0,Math.min(x,220)));
 };
 const up=()=>{if(start.current?.locked&&dx>=THRESHOLD)onSwipe();start.current=null;setDx(0);};
 return <div className="swipe-wrap">
  <div className="swipe-hint" aria-hidden style={{opacity:Math.min(1,dx/THRESHOLD)}}>{label}<ChevronRight size={18}/></div>
  <div className={'swipe-card'+(dx?' dragging':'')} style={{transform:dx?`translateX(${dx}px)`:undefined}} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>{children}</div>
 </div>;
}

function DaySummary({orders}){
 const midnight=new Date();midnight.setHours(0,0,0,0);
 const today=orders.filter(o=>new Date(o.created_at)>=midnight);
 const delivered=today.filter(o=>o.status==='Delivered'),cancelled=today.filter(o=>o.status==='Cancelled');
 const prep=today.filter(o=>o.ready_at).map(o=>(new Date(o.ready_at)-new Date(o.created_at))/60000);
 const avg=prep.length?prep.reduce((a,b)=>a+b,0)/prep.length:null;
 const counts={};for(const o of delivered)for(const m of o.items)counts[m.name]=(counts[m.name]||0)+m.quantity;
 const best=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,3);
 const rewards=delivered.filter(o=>o.reward).length;
 return <section className="day-summary" aria-label="Today's summary">
  <div className="summary-stat"><span>Revenue today</span><strong>{money(delivered.reduce((n,o)=>n+o.total,0))}</strong></div>
  <div className="summary-stat"><span>Delivered</span><strong>{delivered.length}</strong>{cancelled.length>0&&<small>{cancelled.length} cancelled</small>}</div>
  <div className="summary-stat"><span>Avg. preparation</span><strong>{avg===null?'–':Math.round(avg)+' min'}</strong></div>
  <div className="summary-stat best"><span>Best sellers</span>{best.length?<ol>{best.map(([n,q])=><li key={n}><span>{n}</span><strong>{q}</strong></li>)}</ol>:<strong>–</strong>}{rewards>0&&<small>{rewards} free item reward{rewards>1?'s':''}</small>}</div>
 </section>;
}

export default function Cashier(){
 const [uploading,setUploading]=useState(false),[orderTab,setOrderTab]=useState('All'),[query,setQuery]=useState('');
 const [session,setSession]=useState(null),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [orders,setOrders]=useState([]),[open,setOpen]=useState(true),[view,setView]=useState('orders'),[connected,setConnected]=useState(false),[lastSync,setLastSync]=useState(0),[sound,setSound]=useState(false);
 const [menu,setMenu]=useState([]),[optionGroups,setOptionGroups]=useState([]),[edit,setEdit]=useState(null),[qr,setQr]=useState(''),[url,setUrl]=useState(new URL('./',location.href).href.split('#')[0]),[generatedUrl,setGeneratedUrl]=useState('');
 const [pending,setPending]=useState({}),[now,setNow]=useState(Date.now());
 const audio=useRef(null),alert=useRef(null),refreshVersion=useRef(0),timers=useRef({}),pendingRef=useRef({});
 const [volume,setVolume]=useState(()=>readSaved('cafe-volume',70)),[audioSettings,setAudioSettings]=useState(false);
 const statusOf=o=>pending[o.id]?.status??o.status;
 const newCount=orders.filter(o=>statusOf(o)==='New').length,hasNew=newCount>0;

 useEffect(()=>{if(sound&&session?.staff&&hasNew)alert.current?.start();else alert.current?.stop();},[sound,session?.staff,hasNew]);
 useEffect(()=>{alert.current?.volume(volume/100);save('cafe-volume',volume);},[volume]);
 useEffect(()=>()=>alert.current?.dispose(),[]);
 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),5000);return()=>clearInterval(id);},[]);
 const loadSession=async()=>{try{const data=await api('session');setCsrf(data.csrf);setSession(data);}catch(e){setError(e.message);}};
 useEffect(()=>{loadSession();},[]);

 async function enableSound(){
  try{
   audio.current??=new (window.AudioContext||window.webkitAudioContext)();
   await audio.current.resume();
   if(audio.current.state!=='running')throw Error('Audio is blocked. Click Enable sound again.');
   alert.current??=createOrderAlert(audio.current);alert.current.volume(volume/100);
   if(!hasNew)alert.current.test();
   setSound(true);
  }catch(e){setError(e.message||'Sound is unavailable in this browser.');}
 }
 async function refresh(){
  const version=++refreshVersion.current;
  try{const data=await api('orders');if(version!==refreshVersion.current)return;setOrders(data.orders);setOpen(data.open);setConnected(true);setLastSync(Date.now());}
  catch{if(version!==refreshVersion.current)return;setConnected(false);}
 }
 useEffect(()=>{if(!session?.staff)return;refresh();const id=setInterval(refresh,3000);return()=>{clearInterval(id);refreshVersion.current++;};},[session?.staff]);

 // ----- Status changes wait 5 seconds so they can be undone before the customer is notified -----
 const dropPending=id=>{clearTimeout(timers.current[id]);delete timers.current[id];delete pendingRef.current[id];setPending(p=>{const n={...p};delete n[id];return n;});};
 async function commit(id){
  const change=pendingRef.current[id];if(!change)return;clearTimeout(timers.current[id]);delete timers.current[id];
  try{await api('status',{id,status:change.status});setOrders(list=>list.map(o=>o.id===id?{...o,status:change.status}:o));}
  catch(e){setError('Order #'+String(id).padStart(3,'0')+': '+e.message);}
  finally{dropPending(id);refresh();}
 }
 function queueStatus(o,status,message){
  if(pendingRef.current[o.id])return;
  const change={status,message,expires:Date.now()+UNDO_MS};
  pendingRef.current[o.id]=change;setPending(p=>({...p,[o.id]:change}));
  timers.current[o.id]=setTimeout(()=>commit(o.id),UNDO_MS);
 }
 // Leaving the page sends anything still waiting, rather than losing it.
 useEffect(()=>{
  const flush=()=>{for(const [id,change] of Object.entries(pendingRef.current))fetch('api.php?action=status',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json','X-CSRF-Token':getCsrf()},body:JSON.stringify({id:Number(id),status:change.status})});};
  window.addEventListener('pagehide',flush);return()=>window.removeEventListener('pagehide',flush);
 },[]);

 async function signIn(e){e.preventDefault();setBusy(true);setError('');try{await api(session.setup?'setup':'login',{password});setPassword('');await loadSession();}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function change(action,data){setBusy(true);setError('');try{await api(action,data);await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function loadMenu(){try{const data=await api('menu');setMenu(data.items);setOptionGroups(data.options||[]);}catch(e){setError(e.message);}}
 useEffect(()=>{if(['menu','shop'].includes(view)&&session?.staff)loadMenu();},[view,session?.staff]);
 async function saveItem(e){e.preventDefault();setBusy(true);setError('');try{const price=Math.round(Number(edit.priceText)*1000);await api('menu_save',{...edit,price,options:edit.options||[]});setEdit(null);await loadMenu();}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function createQr(){try{const target=new URL(url);if(!['http:','https:'].includes(target.protocol))throw Error('Enter an http or https menu URL.');target.hash='';setQr(await QRCode.toDataURL(target.href,{width:900,margin:3,errorCorrectionLevel:'M'}));setGeneratedUrl(target.href);setError('');}catch(e){setError(e.message);}}
 async function signOut(){try{for(const id of Object.keys(pendingRef.current))await commit(Number(id));await api('logout',{});alert.current?.stop();setSound(false);setOrders([]);await loadSession();}catch(e){setError(e.message);}}

 if(!session)return <main className="login"><ErrorNotice error={error}/><Spinner label="Opening workspace…"/></main>;
 if(!session.staff)return <main className="login"><Card><span className="brand-icon"><Receipt24Regular/></span><h1>{session.setup?'Set up your cashier':'Welcome back'}</h1><p className="muted">{session.setup?'Create a staff password on this computer to get started.':'Sign in to receive and manage curbside orders.'}</p><form onSubmit={signIn} className="form-stack"><Field label={session.setup?'Create password (at least 10 characters)':'Staff password'} required><Input type="password" required minLength={session.setup?10:1} maxLength={200} autoComplete={session.setup?'new-password':'current-password'} value={password} onChange={(_,d)=>setPassword(d.value)}/></Field><ErrorNotice error={error}/><Button type="submit" appearance="primary" size="large" disabled={busy}>{busy?'Please wait…':session.setup?'Create workspace':'Sign in'}</Button></form></Card></main>;

 const matches=o=>!query.trim()||String(o.id).includes(query.trim())||o.plate.toLowerCase().includes(query.trim().toLowerCase());
 const isDone=o=>['Delivered','Cancelled'].includes(statusOf(o));
 const active=orders.filter(o=>!isDone(o)&&matches(o)).sort((a,b)=>a.id-b.id);
 const history=orders.filter(o=>isDone(o)&&matches(o)).sort((a,b)=>b.id-a.id);
 const columns=[{name:'New',items:active.filter(o=>statusOf(o)==='New')},{name:'Preparing',items:active.filter(o=>['Accepted','Preparing'].includes(statusOf(o)))},{name:'Ready',items:active.filter(o=>statusOf(o)==='Ready')}];
 const syncAge=lastSync?Math.round((now-lastSync)/1000):null;

 const renderOrder=o=>{
  const status=statusOf(o),done=isDone(o),step=nextStep(status),age=minutesSince(o.created_at,now);
  const ageTone=done?'':age>=10?'late':age>=5?'warn':'';
  const card=<Card className={'order-card status-'+status.toLowerCase()+(pending[o.id]?' is-pending':'')}>
   <div className="line order-meta">
    <span>Order #{String(o.id).padStart(3,'0')}</span>
    <span className="meta-icons">
     {o.notify&&!done?<span className="notify-flag" title="Customer gets a phone notification when you update this order" aria-label="Customer will be notified"><BellRing size={16} aria-hidden/></span>:null}
     {done?<span title={new Date(o.created_at).toLocaleString()}>{new Date(o.done_at||o.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</span>
      :<span className={'age-chip '+ageTone} title={'Ordered at '+new Date(o.created_at).toLocaleTimeString()}><Clock size={14} aria-hidden/>{age} min</span>}
    </span>
   </div>
   <h3 className="plate-number" dir="ltr">{o.plate}</h3>
   <div className="order-items">{o.items.map((m,i)=><div className="ticket-item" key={i}><strong>{m.quantity}</strong><span>{m.name}{m.options?.length>0&&<small className="ticket-options">{m.options.map(x=>x.name).join(', ')}</small>}</span></div>)}</div>
   {o.reward>0&&<p className="reward-flag"><Gift size={16} aria-hidden/>Free item reward (−{money(o.discount)})</p>}
   {o.notes&&<p className="order-note">{o.notes}</p>}
   <div className="line ticket-total"><span>{money(o.total)}</span>{done&&<span className="done-status"><OrderStatus status={status}/>{status==='Cancelled'&&o.cancelled_by==='customer'&&<small>by customer</small>}</span>}</div>
   {!done&&<div className="order-actions">
    <Button appearance="primary" disabled={!!pending[o.id]} onClick={()=>queueStatus(o,step.status,step.done)}>{step.label}</Button>
    <Menu><MenuTrigger disableButtonEnhancement><Button aria-label={'More actions for order '+o.id} disabled={!!pending[o.id]}>...</Button></MenuTrigger><MenuPopover><MenuList><MenuItem onClick={()=>queueStatus(o,'Cancelled','cancelled')}>Cancel order</MenuItem></MenuList></MenuPopover></Menu>
   </div>}
   {!done&&<p className="swipe-tip">Swipe right to {step.label.toLowerCase()}</p>}
  </Card>;
  return done?<div key={o.id}>{card}</div>:<SwipeCard key={o.id} label={step.label} disabled={!!pending[o.id]} onSwipe={()=>queueStatus(o,step.status,step.done)}>{card}</SwipeCard>;
 };

 return <main className="workspace">
  <nav className="workspace-nav" aria-label="Workspace">
   <TabList selectedValue={view} onTabSelect={(_,d)=>setView(d.value)}>{VIEWS.map(([value,label,Icon])=><Tab key={value} value={value} icon={<Icon/>}>{label}{value==='orders'&&active.length>0?` (${active.length})`:''}</Tab>)}</TabList>
   <div className="workspace-tools">
    <StatusIcon kind={connected?'connected':'disconnected'} label={connected?`Connected · updated ${syncAge??0}s ago`:'Disconnected · retrying every 3 seconds'}/>
    <Button appearance="subtle" icon={<Speaker2Regular/>} aria-label="Sound settings" title="Sound settings" onClick={()=>setAudioSettings(true)}/>
    <Button appearance="subtle" icon={<SignOutRegular/>} aria-label="Sign out" title="Sign out" onClick={signOut}/>
   </div>
  </nav>
  {!sound&&<div className={'sound-banner'+(hasNew?' urgent':'')} role="alert">
   <VolumeIcon active size={24}/>
   <span>{hasNew?`${newCount} new order${newCount>1?'s':''} waiting – sound is off`:'Sound is off. You will not hear new orders.'}</span>
   <Button appearance="primary" onClick={enableSound}>Enable sound</Button>
  </div>}
  <section className="workspace-content">
   <div className="workspace-heading"><h1>{TITLES[view]}</h1>
    {['orders','history'].includes(view)&&<div className="workspace-tools"><Button appearance="subtle" icon={<VolumeIcon active={!sound} size={24}/>} onClick={()=>setAudioSettings(true)}>{sound?'Sound on':'Sound off'}</Button><Switch checked={open} disabled={busy||!connected} onChange={(_,d)=>change('open',{open:d.checked})} label={open?'Accepting orders':'Ordering paused'}/></div>}
   </div>
   <ErrorNotice error={error}/>
   {!connected&&<MessageBar intent="error"><MessageBarBody>Connection lost. Orders may be out of date. Reconnecting automatically.</MessageBarBody></MessageBar>}
   {['orders','history'].includes(view)&&<div className="order-filters">{view==='orders'&&<TabList selectedValue={orderTab} onTabSelect={(_,d)=>setOrderTab(d.value)}><Tab value="All">All ({active.length})</Tab>{columns.map(c=><Tab key={c.name} value={c.name}>{c.name} ({c.items.length})</Tab>)}</TabList>}{view==='history'&&<span/>}<Input aria-label="Search plate or order number" placeholder="Search plate or order #" value={query} onChange={(_,d)=>setQuery(d.value)}/></div>}
   {view==='orders'?<div className={'order-board '+(orderTab!=='All'?'filtered-board':'')}>{columns.filter(column=>orderTab==='All'||column.name===orderTab).map(column=><section key={column.name} className={'board-column column-'+column.name.toLowerCase()} aria-label={column.name+' orders'}><div className="column-heading"><h2><OrderStatus status={column.name}/></h2><span className="column-count">{column.items.length}</span></div><div className="column-orders">{column.items.length?column.items.map(renderOrder):<p className="column-empty">No {column.name.toLowerCase()} orders</p>}</div></section>)}</div>
   :view==='history'?<><DaySummary orders={orders}/><div className="history-grid">{history.length?history.map(renderOrder):<p className="muted">No completed orders in the last 24 hours.</p>}</div></>
   :view==='shop'?<ShopManagement api={api} optionGroups={optionGroups} onOptionsSaved={setOptionGroups}/>
   :view==='menu'?<><div className="line section-title"><h2>{menu.length} menu items</h2><Button appearance="primary" icon={<Add20Regular/>} onClick={()=>setEdit({name:'',name_ar:'',description:'',description_ar:'',category:'Coffee',category_ar:'',image:'',priceText:'',available:true,options:[]})}>Add item</Button></div><div className="menu-admin">{menu.map(m=><Card key={m.id}><div className="line"><div><h3>{m.name}</h3><p className="muted">{m.category} · {money(m.price)}</p></div><StatusIcon kind={m.available?'available':'soldout'} label={m.available?'Available':'Sold out'}/></div><p>{m.description}</p>{m.options?.length>0&&<p className="small muted">Options: {m.options.map(id=>optionGroups.find(g=>g.id===id)?.name).filter(Boolean).join(', ')}</p>}<Button onClick={()=>setEdit({...m,priceText:(m.price/1000).toFixed(3),available:!!m.available,options:m.options||[]})}>Edit item</Button></Card>)}</div></>
   :<Card className="qr-card"><QrCode24Regular/><h2>A quick scan. A good coffee.</h2><p>Use the public customer menu address for your printed QR. Every customer uses the same code and enters their plate number.</p><Field label="Customer menu URL"><Input type="url" value={url} onChange={(_,d)=>{setUrl(d.value);setQr('');}}/></Field><p className="small muted">For a local test, use this computer’s LAN address and connect the phone to the same Wi-Fi. Customers on mobile data need a publicly hosted HTTPS address.</p><Button appearance="primary" onClick={createQr}>Generate QR code</Button>{qr&&<div className="qr-preview"><img src={qr} alt="QR code for the customer menu"/><p>{generatedUrl}</p><Button as="a" href={qr} download="cafe-order-qr.png">Download QR</Button></div>}</Card>}
  </section>

  <div className="undo-stack" aria-live="polite">{Object.entries(pending).map(([id,p])=><div key={id} className="undo-toast" role="status">
   <span>Order #{String(id).padStart(3,'0')} {p.message}</span>
   <Button appearance="transparent" className="undo-button" onClick={()=>dropPending(Number(id))}>Undo</Button>
   <span className="undo-timer" style={{animationDuration:UNDO_MS+'ms'}}/>
  </div>)}</div>

  <Dialog open={audioSettings} onOpenChange={(_,d)=>setAudioSettings(d.open)}><DialogSurface><DialogBody><DialogTitle>Sound alerts</DialogTitle><DialogContent><div className="form-stack"><p>New orders trigger a double beep every four seconds until all are accepted or cancelled. Keep this page open and the device awake.</p><Field label={'Volume: '+volume+'%'}><Slider min={10} max={100} step={5} value={volume} onChange={(_,d)=>setVolume(d.value)}/></Field><Button onClick={async()=>{await enableSound();if(hasNew)alert.current?.test();}}>Test sound</Button><p className="small muted">After reloading, enable sound again. Sound settings do not acknowledge orders.</p></div></DialogContent><DialogActions><Button appearance="primary" onClick={()=>setAudioSettings(false)}>Done</Button></DialogActions></DialogBody></DialogSurface></Dialog>
  <Dialog open={!!edit} onOpenChange={(_,d)=>{if(!d.open&&!busy&&!uploading)setEdit(null);}}><DialogSurface>{edit&&<form onSubmit={saveItem}><DialogBody><DialogTitle>{edit.id?'Edit menu item':'Add menu item'}</DialogTitle><DialogContent><div className="form-stack">
   {[['name','Name',100],['name_ar','Arabic name',100],['category','Category',40],['category_ar','Arabic category',40],['description','Description',250],['description_ar','Arabic description',250]].map(([key,label,max])=><Field key={key} label={label} required={['name','category'].includes(key)}><Input required={['name','category'].includes(key)} maxLength={max} dir={key.endsWith('_ar')?'rtl':'ltr'} value={edit[key]||''} onChange={(_,d)=>setEdit({...edit,[key]:d.value})}/></Field>)}
   <ImageField label="Menu photo" value={edit.image||''} onChange={value=>setEdit(current=>({...current,image:value}))} api={api} onBusy={setUploading} disabled={busy}/>
   <Field label="Price (OMR)" required><Input type="number" required min="0" max="100" step="0.001" value={edit.priceText} onChange={(_,d)=>setEdit({...edit,priceText:d.value})}/></Field>
   {optionGroups.length>0&&<Field label="Customer options" hint="Customers choose one from each ticked group. Edit the groups in Shop."><div className="option-checks">{optionGroups.map(g=><Checkbox key={g.id} label={g.name+' ('+g.choices.map(c=>c.name).join(', ')+')'} checked={edit.options.includes(g.id)} onChange={(_,d)=>setEdit(cur=>({...cur,options:d.checked?[...cur.options,g.id]:cur.options.filter(x=>x!==g.id)}))}/>)}</div></Field>}
   <Switch label="Available to order" checked={edit.available} onChange={(_,d)=>setEdit({...edit,available:d.checked})}/><ErrorNotice error={error}/>
  </div></DialogContent><DialogActions><Button disabled={busy||uploading} onClick={()=>setEdit(null)}>Cancel</Button><Button type="submit" disabled={busy||uploading} appearance="primary">{busy?'Saving…':'Save item'}</Button></DialogActions></DialogBody></form>}</DialogSurface></Dialog>
 </main>;
}
