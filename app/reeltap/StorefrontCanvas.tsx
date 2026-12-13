import {useEffect,useRef,useState} from "react";
import type {CSSProperties} from "react";
import {createPortal} from "react-dom";
import storefrontCSS from "../../extensions/reeltap-theme/assets/reeltap.css?raw";
import {safeCover} from "./library.mjs";
import {contrast,normalizeWidget} from "./widget.mjs";
import {previewFontFaces,themePreviewStyle,type StoreTheme} from "./theme-preview";

type Video={id:string;handle:string;title:string;cover:string};
type Settings=ReturnType<typeof normalizeWidget>;
// The frame is a static, script-disabled document. React owns all dynamic markup;
// user titles and image URLs never become HTML or CSS source.
const frameDocument='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+storefrontCSS+'\nhtml,body{margin:0;min-height:100%;font:15px/1.45 system-ui,sans-serif;background:#fff;color:#171717}body{overflow-x:hidden} .rt-card{cursor:default} .rt-card:hover{transform:none} .rt-widget .rt-track:focus-visible{outline:2px solid #006b9e;outline-offset:-2px}</style></head><body><main id="preview-root"></main></body></html>';
export default function StorefrontCanvas({settings:s,device,videos,theme=null}:{settings:Settings;device:string;videos:Video[];theme?:StoreTheme|null}){
 const holder=useRef<HTMLDivElement>(null),frame=useRef<HTMLIFrameElement>(null);
 const [root,setRoot]=useState<HTMLElement|null>(null),[width,setWidth]=useState(390);
 const canvasWidth=device==="mobile"?390:1280,canvasHeight=device==="mobile"?520:460;
 useEffect(()=>{const element=holder.current;if(!element)return;const measure=()=>setWidth(element.clientWidth);measure();const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect();},[]);
 const scale=Math.max(.1,Math.min(1,width/canvasWidth));
 const style={
   ...themePreviewStyle(theme),
   "--rt-radius":s.radius+"px","--rt-mobile":s.mobile,"--rt-desktop":s.desktop,"--rt-gap":s.gap+"px","--rt-padding":s.padding+"px","--rt-width":s.maxWidth+"px","--rt-ratio":s.ratio,"--rt-bottom":"16px",
   background:"var(--rt-bg,var(--rt-theme-surface,#fff))",color:"var(--rt-text,var(--rt-theme-ink,#171717))",fontFamily:"var(--rt-theme-body-font,inherit)",
   ...(!s.inheritTheme?{"--rt-bg":s.background,"--rt-text":s.text,"--rt-accent":s.accent,"--rt-accent-text":contrast(s.accent,"#ffffff")>=4.5?"#ffffff":"#000000"}:{}),
 } as CSSProperties;
 return <div ref={holder} className="rt-storefront-canvas">
 <div className="rt-storefront-frame" style={{width:canvasWidth*scale,height:canvasHeight*scale}}>
 <iframe ref={frame} title={device==="mobile"?"Mobile widget appearance":"Desktop widget appearance"} sandbox="allow-same-origin" srcDoc={frameDocument} onLoad={()=>setRoot(frame.current?.contentDocument?.getElementById("preview-root")||null)} style={{width:canvasWidth,height:canvasHeight,transform:"scale("+scale+")"}}/>
 {root&&createPortal(<div className={"rt-widget rt-"+s.layout} style={style}>
 {theme&&<style>{previewFontFaces(theme)}</style>}
 <div className="rt-heading-row"><h2 style={{fontFamily:"var(--rt-theme-heading-font,inherit)"}}>{s.heading}</h2></div>
 {/* Keyboard access to this overflow scroller is required even though its cards are read-only. */}
 {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
 {videos.length?<div className="rt-track" role="region" tabIndex={0} aria-label="Scrollable video layout preview">{videos.slice(0,s.limit).map(v=><div className="rt-card" key={v.id}><span className="rt-poster">{safeCover(v.cover)?<img src={safeCover(v.cover)} alt=""/>:<span className="rt-provider">Video</span>}<span className="rt-play" aria-hidden="true">▶</span>{(s.showCTA||s.layout==="hero")&&<span className="rt-card-cta">Shop now</span>}</span>{s.showTitle&&<span className="rt-card-title">{v.title}</span>}</div>)}</div>:<p style={{padding:"16px 0",fontSize:14}}>No published videos to preview.</p>}
 </div>,root)}
 </div></div>;
}
