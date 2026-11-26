import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {FluentProvider,webLightTheme,Button} from '@fluentui/react-components';
import {DrinkCoffee24Regular} from '@fluentui/react-icons';
import './tailwind.css';
import './style.css';
import Customer from './customer';
import Cashier from './cashier';
import {api} from './api';
import {ShopContext,defaultShop} from './shop';

function readSaved(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{}}
function foreground(hex){const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?'#242424':'#ffffff';}
function shade(hex,factor){return '#'+hex.slice(1).match(/../g).map(v=>Math.round(parseInt(v,16)*factor).toString(16).padStart(2,'0')).join('');}
function App(){
 const staffPage=/\/cashier(?:\.php)?\/?$/.test(location.pathname);
 const [shop,setShop]=useState(defaultShop),[lang,setLang]=useState(()=>readSaved('cafe-language','en')==='ar'?'ar':'en');
 const activeLang=staffPage?'en':lang;
 useEffect(()=>{let done=false;api('shop').then(data=>{if(!done)setShop(data);}).catch(()=>{});return()=>{done=true;};},[]);
 useEffect(()=>{save('cafe-language',lang);document.documentElement.lang=activeLang;document.documentElement.dir=activeLang==='ar'?'rtl':'ltr';document.title=(activeLang==='ar'?(shop.name_ar||shop.name):shop.name)+(staffPage?' | Staff':'');},[lang,activeLang,shop,staffPage]);
 if(location.hash==='#cashier'){location.replace(new URL('cashier',document.baseURI).href);return null;}
 const theme={...webLightTheme,colorBrandBackground:shop.primary,colorBrandBackgroundHover:shade(shop.primary,.85),colorBrandBackgroundPressed:shade(shop.primary,.7),colorNeutralForegroundOnBrand:foreground(shop.primary),colorBrandForeground1:shade(shop.primary,.75),colorBrandStroke1:shop.primary};
 return <ShopContext.Provider value={{shop,setShop,lang:activeLang}}><FluentProvider theme={theme} dir={activeLang==='ar'?'rtl':'ltr'} style={{'--shop-primary':shop.primary,'--shop-background':shop.background,'--shop-onbackground':foreground(shop.background)}} className={staffPage?'staff-app':'customer-app'}>
  <header className="topbar"><a className="brand" href="./">{shop.logo?<img className="brand-logo" src={shop.logo} alt=""/>:<span className="brand-icon"><DrinkCoffee24Regular/></span>}<span>{activeLang==='ar'?(shop.name_ar||shop.name):shop.name}</span></a><span className="header-caption">{staffPage?'Staff workspace':activeLang==='ar'?'طلبك إلى سيارتك':'Order to your car'}</span>{!staffPage&&<Button appearance="subtle" onClick={()=>setLang(lang==='ar'?'en':'ar')} aria-label={lang==='ar'?'Switch to English':'التبديل إلى العربية'}>{lang==='ar'?'English':'العربية'}</Button>}</header>
  {staffPage?<Cashier/>:<Customer api={api}/>}
 </FluentProvider></ShopContext.Provider>;
}
createRoot(document.getElementById('root')).render(<App/>);
