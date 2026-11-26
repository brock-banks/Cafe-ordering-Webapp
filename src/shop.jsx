import React,{useState,useEffect,createContext,useContext} from 'react';
import {Button,Input,Field,Card,Switch,MessageBar,MessageBarBody} from '@fluentui/react-components';
import {Delete20Regular,Add20Regular} from '@fluentui/react-icons';
export const ShopContext=createContext(null);
export const useShop=()=>useContext(ShopContext);
export const defaultShop={name:'Cafe',name_ar:'كافيه',logo:'',primary:'#0f6cbd',background:'#fafafa',loyalty_enabled:true,loyalty_stamps:10};
export function ImageField({label,value='',onChange,api,disabled=false,onBusy}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function upload(file){
  if(!file)return;setError('');if(file.size>3000000){setError('Choose an image smaller than 3 MB.');return;}
  setBusy(true);onBusy?.(true);
  try{const image=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Cannot read image.'));r.readAsDataURL(file);});const result=await api('image_upload',{image});onChange(result.url);}
  catch(e){setError(e.message);}finally{setBusy(false);onBusy?.(false);}
 }
 return <Field label={label} hint="Upload PNG, JPEG or WebP (up to 3 MB), or paste an HTTPS image URL."><div className="image-editor">{value&&<img src={value} alt={label} className="image-editor-preview"/>}<Input aria-label={label+' URL'} placeholder="https://..." value={value} disabled={disabled||busy} onChange={(_,d)=>onChange(d.value)}/><input aria-label={'Upload '+label} type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled||busy} onChange={e=>{upload(e.target.files?.[0]);e.target.value='';}}/>{value&&<Button disabled={disabled||busy} onClick={()=>onChange('')}>Remove image</Button>}{busy&&<p>Uploading...</p>}{error&&<p role="alert" className="sold-out">{error}</p>}</div></Field>;
}

const newId=()=>Math.random().toString(36).slice(2,10);
const toDraft=groups=>groups.map(g=>({...g,choices:g.choices.map(c=>({...c,priceText:(c.price/1000).toFixed(3)}))}));

/** Option groups (Size, Milk, …) that menu items can offer; each choice may add to the price. */
function OptionsEditor({api,groups,onSaved}){
 const [draft,setDraft]=useState(()=>toDraft(groups)),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 useEffect(()=>setDraft(toDraft(groups)),[groups]);
 const edit=fn=>{setDraft(d=>fn(structuredClone(d)));setSaved(false);};
 async function save(){
  setBusy(true);setError('');
  try{
   const payload=draft.map(g=>({id:g.id,name:g.name,name_ar:g.name_ar||'',choices:g.choices.map(c=>({id:c.id,name:c.name,name_ar:c.name_ar||'',price:Math.round(Number(c.priceText||0)*1000)}))}));
   const result=await api('options_save',{groups:payload});onSaved(result.groups);setSaved(true);
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <Card className="options-editor">
  <h2>Drink options</h2>
  <p className="small muted">Customers pick one choice from each group an item uses. Turn groups on per item in Menu. The first choice is the default.</p>
  {draft.map((g,gi)=><fieldset key={g.id} className="option-editor-group">
   <div className="option-editor-row group-row">
    <Input aria-label="Group name" placeholder="Group name, e.g. Size" value={g.name} onChange={(_,v)=>edit(d=>{d[gi].name=v.value;return d;})}/>
    <Input aria-label="Arabic group name" dir="rtl" placeholder="الاسم بالعربية" value={g.name_ar||''} onChange={(_,v)=>edit(d=>{d[gi].name_ar=v.value;return d;})}/>
    <Button appearance="subtle" icon={<Delete20Regular/>} aria-label={'Remove group '+g.name} onClick={()=>edit(d=>{d.splice(gi,1);return d;})}/>
   </div>
   {g.choices.map((c,ci)=><div key={c.id} className="option-editor-row">
    <Input aria-label="Choice" placeholder="Choice" value={c.name} onChange={(_,v)=>edit(d=>{d[gi].choices[ci].name=v.value;return d;})}/>
    <Input aria-label="Arabic choice" dir="rtl" placeholder="بالعربية" value={c.name_ar||''} onChange={(_,v)=>edit(d=>{d[gi].choices[ci].name_ar=v.value;return d;})}/>
    <Input aria-label="Extra price (OMR)" type="number" min="0" max="20" step="0.001" contentBefore="+" value={c.priceText} onChange={(_,v)=>edit(d=>{d[gi].choices[ci].priceText=v.value;return d;})}/>
    <Button appearance="subtle" icon={<Delete20Regular/>} aria-label={'Remove choice '+c.name} disabled={g.choices.length<=1} onClick={()=>edit(d=>{d[gi].choices.splice(ci,1);return d;})}/>
   </div>)}
   <Button appearance="subtle" size="small" icon={<Add20Regular/>} disabled={g.choices.length>=10} onClick={()=>edit(d=>{d[gi].choices.push({id:newId(),name:'',name_ar:'',priceText:'0.000'});return d;})}>Add choice</Button>
  </fieldset>)}
  <Button icon={<Add20Regular/>} disabled={draft.length>=10} onClick={()=>edit(d=>[...d,{id:newId(),name:'',name_ar:'',choices:[{id:newId(),name:'',name_ar:'',priceText:'0.000'}]}])}>Add option group</Button>
  {error&&<MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
  {saved&&<MessageBar intent="success"><MessageBarBody>Drink options saved.</MessageBarBody></MessageBar>}
  <Button appearance="primary" disabled={busy} onClick={save}>{busy?'Saving...':'Save drink options'}</Button>
 </Card>;
}

export function ShopManagement({api,optionGroups=[],onOptionsSaved=()=>{}}){
 const {shop,setShop}=useShop();const [draft,setDraft]=useState(shop),[busy,setBusy]=useState(false),[uploading,setUploading]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 useEffect(()=>setDraft(shop),[shop]);
 function update(key,value){setDraft(s=>({...s,[key]:value}));setSaved(false);}
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{const result=await api('shop_save',{...draft,loyalty_stamps:Number(draft.loyalty_stamps)});setShop(result);setSaved(true);}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <div className="shop-layout">
  <div className="shop-column">
   <Card className="shop-form"><h2>Shop identity</h2><form onSubmit={submit} className="form-stack">
    <Field label="Shop name" required><Input required maxLength={80} value={draft.name} onChange={(_,d)=>update('name',d.value)}/></Field>
    <Field label="Arabic shop name"><Input dir="rtl" maxLength={80} value={draft.name_ar} onChange={(_,d)=>update('name_ar',d.value)}/></Field>
    <ImageField label="Shop logo" value={draft.logo} onChange={v=>update('logo',v)} api={api} onBusy={setUploading}/>
    <div className="colour-fields">{[['primary','Brand colour'],['background','Page background']].map(([key,label])=><Field key={key} label={label}><input aria-label={label} type="color" value={draft[key]} onChange={e=>update(key,e.target.value)}/><span className="small muted">{draft[key]}</span></Field>)}</div>
    <h2 className="form-subhead">Loyalty stamp card</h2>
    <Switch label="Give customers a stamp card" checked={draft.loyalty_enabled!==false} onChange={(_,d)=>update('loyalty_enabled',d.checked)}/>
    <Field label="Items needed for a free item" hint="Customers get 1 stamp per delivered item, linked to their plate number. The free item is the cheapest item in the order where they use it."><Input type="number" min="3" max="50" step="1" disabled={draft.loyalty_enabled===false} value={String(draft.loyalty_stamps??10)} onChange={(_,d)=>update('loyalty_stamps',d.value)}/></Field>
    {error&&<MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}{saved&&<MessageBar intent="success"><MessageBarBody>Shop details saved.</MessageBarBody></MessageBar>}
    <Button type="submit" appearance="primary" disabled={busy||uploading}>{busy?'Saving...':'Save shop settings'}</Button>
   </form></Card>
   <OptionsEditor api={api} groups={optionGroups} onSaved={onOptionsSaved}/>
  </div>
  <Card className="shop-preview" style={{background:draft.background}}><p className="eyebrow">CUSTOMER HEADER PREVIEW</p><div className="preview-brand">{draft.logo?<img src={draft.logo} alt="Shop logo preview"/>:<span style={{background:draft.primary}}/>}<h2>{draft.name||'Your shop'}</h2></div><p dir="rtl">{draft.name_ar}</p><div className="preview-colour" style={{borderColor:draft.primary,color:draft.primary}}>Your brand colour</div><p className="small muted">Your saved name, logo and colours appear on the customer menu. Order status colours remain consistent.</p></Card>
 </div>;
}
