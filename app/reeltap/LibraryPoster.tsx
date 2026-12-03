import {useState,useRef,useEffect} from "react";
type Props={href:string;title:string;cover:string;source:string;platform:string};
export default function LibraryPoster({href,title,cover,source,platform}:Props){
 const [playing,setPlaying]=useState(false),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const stop=()=>{if(timer.current){clearTimeout(timer.current);timer.current=null;}setPlaying(false);};
 useEffect(()=>{
   const media=window.matchMedia("(prefers-reduced-motion: reduce)");
   const stopPreview=()=>{if(document.hidden||media.matches){if(timer.current){clearTimeout(timer.current);timer.current=null;}setPlaying(false);}};
   document.addEventListener("visibilitychange",stopPreview);media.addEventListener("change",stopPreview);
   return()=>{if(timer.current)clearTimeout(timer.current);document.removeEventListener("visibilitychange",stopPreview);media.removeEventListener("change",stopPreview);};
 },[]);
 return <a href={href} aria-label={"Edit "+title} className="rt-library-cover" onPointerEnter={e=>{
   if(!source||e.pointerType!=="mouse"||document.hidden||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
   if(timer.current)clearTimeout(timer.current);
   timer.current=setTimeout(()=>{if(!document.hidden&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)setPlaying(true);},250);
 }} onPointerLeave={stop} onBlur={stop}>
 {cover?<img loading="lazy" alt="" src={cover}/>:<span className="rt-poster-fallback">{platform} video</span>}
 {playing&&source&&<video src={source} poster={cover||undefined} autoPlay muted playsInline preload="none" aria-hidden="true" onError={stop} onEnded={stop}><track kind="captions"/></video>}
 </a>;
}
