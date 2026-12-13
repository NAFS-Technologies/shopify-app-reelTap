import {useFetcher} from "react-router";
import type {CSSProperties,ReactNode} from "react";
import {useEffect,useRef,useState} from "react";
import {parseStoreTheme,previewFontFaces,storefrontUrl,themePreviewStyle,type StoreTheme} from "./theme-preview";
import {contrast,normalizeWidget} from "./widget.mjs";

type Variant={id:string;title:string;price:string;availableForSale:boolean};
type Product={id:string;title:string;vendor:string;url:string|null;image:string;alt:string;variants:Variant[]};
type Data={
 error?:string;handle?:string;platform?:string;original?:string;captions?:string;
 preview?:{url:string;cover:string};products?:Product[];currency?:string;storefront?:string;
};
type Props={video:string;title:string;device:string;settings:ReturnType<typeof normalizeWidget>;theme:StoreTheme|null;onTheme:(theme:StoreTheme)=>void;children:ReactNode};
type ThemeRequest={id:string;origin:string;popup:Window;timeout:number;fallback:number|undefined};

export default function WidgetPreview({video,title,device,settings,theme,onTheme,children}:Props){
 const f=useFetcher<Data>(),dialog=useRef<HTMLDialogElement>(null),media=useRef<HTMLVideoElement>(null),track=useRef<HTMLTrackElement>(null);
 const pending=useRef<ThemeRequest|null>(null);
 const [opened,setOpened]=useState(false),[playing,setPlaying]=useState(false),[muted,setMuted]=useState(true);
 const [productId,setProductId]=useState(""),[variantId,setVariantId]=useState("");
 const [themeStatus,setThemeStatus]=useState(""),[cartStatus,setCartStatus]=useState("");
 const data=f.data?.handle===video?f.data:undefined;
 const products=data?.products||[];
 const product=products.find(item=>item.id===productId)||products[0];
 const variant=product?.variants.find(item=>item.id===variantId)||product?.variants.find(item=>item.availableForSale)||product?.variants[0];
 const storefront=storefrontUrl(data?.storefront),productPage=storefrontUrl(product?.url);

 function cancelThemeRequest(){
   const current=pending.current;
   if(!current)return;
   pending.current=null;
   window.clearTimeout(current.timeout);
   window.clearTimeout(current.fallback);
   current.popup.close();
 }
 useEffect(()=>{
   function receiveTheme(event:MessageEvent){
     const current=pending.current;
     if(!current||event.origin!==current.origin||event.source!==current.popup||event.data?.type!=="reeltap:theme-preview"||event.data.id!==current.id)return;
     const profile=parseStoreTheme(event.data.theme,event.data.fonts,event.origin);
     if(!profile)return;
     cancelThemeRequest();
     onTheme(profile);
     setThemeStatus("Live theme matched.");
   }
   window.addEventListener("message",receiveTheme);
   return()=>{window.removeEventListener("message",receiveTheme);cancelThemeRequest();};
 },[onTheme]);
 useEffect(()=>{
   const element=track.current;
   if(!opened||!element||!data?.captions)return;
   const url=URL.createObjectURL(new Blob([data.captions],{type:"text/vtt"}));
   element.src=url;
   return()=>{element.removeAttribute("src");URL.revokeObjectURL(url);};
 },[opened,data?.captions,f.state]);

 function open(){
   setOpened(true);
   setPlaying(false);
   setCartStatus("");
   dialog.current?.showModal();
   f.load("/app/widget-preview/"+encodeURIComponent(video));
 }
 function close(){
   cancelThemeRequest();
   setOpened(false);
 }
 function matchTheme(){
   if(!storefront)return;
   cancelThemeRequest();
   const url=new URL(productPage?.origin===storefront.origin?productPage.href:storefront.href);
   const id=crypto.randomUUID();
   const hash=new URLSearchParams({"reeltap-theme":id,"reeltap-origin":window.location.origin}).toString();
   url.hash=hash;
   const home=new URL("/",storefront.origin);
   home.hash=hash;
   const popup=window.open(url.href,"reeltap-live-theme","popup,width=520,height=820");
   if(!popup){setThemeStatus("Allow pop-ups to match the live store theme.");return;}
   setThemeStatus("Matching the live store theme…");
   const timeout=window.setTimeout(()=>{
     if(pending.current?.id!==id)return;
     cancelThemeRequest();
     setThemeStatus("Theme unavailable. Make sure this product page or the homepage displays a ReelTap block.");
   },15000);
   const fallback=url.href!==home.href?window.setTimeout(()=>{
     if(pending.current?.id===id&&!popup.closed)popup.location.href=home.href;
   },5000):undefined;
   pending.current={id,origin:url.origin,popup,timeout,fallback};
 }
 function togglePlayback(){
   const clip=media.current;
   if(!clip)return;
   if(clip.paused)void clip.play().catch(()=>setPlaying(false));
   else clip.pause();
 }
 const manualColors=!settings.inheritTheme?{"--rt-bg":settings.background,"--rt-text":settings.text,"--rt-accent":settings.accent,"--rt-accent-text":contrast(settings.accent,"#ffffff")>=4.5?"#ffffff":"#000000"}:{};
 const style={...themePreviewStyle(theme),...manualColors} as CSSProperties;
 const price=variant&&data?.currency?new Intl.NumberFormat(undefined,{style:"currency",currency:data.currency}).format(Number(variant.price)):"";
 return <>
   <button type="button" className="rt-widget-preview-trigger" aria-label={"Preview "+title} onClick={open}>{children}</button>
   <dialog ref={dialog} className="rt-admin-dialog rt-preview-dialog rt-theme-preview-dialog" data-device={device} aria-label={"Preview "+title} onClose={close}>
     <div className="rt-section-head">
       <h2>{title}</h2>
       <button type="button" className="rt-icon-button" aria-label="Close preview" onClick={()=>dialog.current?.close()}>×</button>
     </div>
     {opened&&(f.state!=="idle"?<s-spinner accessibilityLabel="Loading preview"/>:data?
       <>
         <div className="rt-preview-theme-row">
           <s-button disabled={!storefront} onClick={matchTheme}>{theme?"Refresh live theme":"Match live theme"}</s-button>
           <span className="rt-muted" role="status">{themeStatus||(theme?"Live theme matched.":"Using ReelTap default styles.")}</span>
         </div>
         <div className="rt-theme-demo" style={style}>
           {theme&&<style>{previewFontFaces(theme)}</style>}
           <div className="rt-theme-demo-media">
             {data.preview?.url?
               <>
                 <video ref={media} playsInline preload="metadata" muted={muted} src={data.preview.url} poster={data.preview.cover||undefined} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)}>
                   <track ref={track} kind="captions" label="Captions" default={Boolean(data.captions)}/>
                 </video>
                 <div className="rt-theme-demo-controls">
                   <button type="button" onClick={togglePlayback}>{playing?"Pause video":"Play video"}</button>
                   <button type="button" onClick={()=>setMuted(value=>!value)}>{muted?"Unmute sound":"Mute sound"}</button>
                 </div>
               </>:
               <>
                 {data.preview?.cover&&<img alt="" src={data.preview.cover}/>}
                 {data.original?<s-link href={data.original} target="_blank">Open original video</s-link>:<s-paragraph>Video is still processing.</s-paragraph>}
               </>}
           </div>
           <section className="rt-theme-demo-product" aria-label="Product panel preview">
             {products.length>1&&<label>Tagged product
               <select value={product?.id} onChange={event=>{setProductId(event.target.value);setVariantId("");setCartStatus("");}}>
                 {products.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
               </select>
             </label>}
             {product?
               <>
                 <div className="rt-theme-demo-item">
                   {product.image&&<img src={product.image} alt={product.alt}/>}
                   <div>
                     {product.vendor&&<span className="rt-theme-demo-vendor">{product.vendor}</span>}
                     <h3>{product.title}</h3>
                     <span>{price}</span>
                   </div>
                 </div>
                 {product.variants.length>1&&<label>Option
                   <select value={variant?.id} onChange={event=>{setVariantId(event.target.value);setCartStatus("");}}>
                     {product.variants.map(item=><option key={item.id} value={item.id} disabled={!item.availableForSale}>{item.title}{item.availableForSale?"":" — Sold out"}</option>)}
                   </select>
                 </label>}
                 <button type="button" className="rt-theme-demo-action" disabled={!variant?.availableForSale} onClick={()=>setCartStatus("Added to preview cart.")}>{variant?.availableForSale?"Add to cart":"Sold out"}</button>
                 <span role="status" className="rt-theme-demo-feedback">{cartStatus}</span>
                 {productPage&&<s-link href={productPage.href} target="_blank">Open storefront product</s-link>}
               </>:
               <p>No tagged products.</p>}
           </section>
         </div>
       </>:<s-banner tone="warning">{f.data?.error||"Preview unavailable."}</s-banner>)}
   </dialog>
 </>;
}
