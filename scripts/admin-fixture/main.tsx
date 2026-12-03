import {useState} from "react";
import {createRoot} from "react-dom/client";
import StorefrontCanvas from "../../app/reeltap/StorefrontCanvas";
import LibraryPoster from "../../app/reeltap/LibraryPoster";
import {normalizeWidget,widgetDefaults,widgetLayouts} from "../../app/reeltap/widget.mjs";
import "../../app/reeltap/admin.css";
import "../../app/reeltap/creative.css";
import "./fixture.css";
const videos=Array.from({length:6},(_,i)=>({id:String(i),handle:"fixture-"+i,title:"Fixture video "+(i+1),cover:""}));
function Fixture(){
 const [device,setDevice]=useState("mobile"),[layout,setLayout]=useState("carousel"),[titles,setTitles]=useState(true),[gap,setGap]=useState(12);
 const settings=normalizeWidget({...widgetDefaults,layout,showTitle:titles,gap});
 return <main className="rt-admin"><h1>Admin component fixture</h1><div className="fixture-controls">
 <button type="button" onClick={()=>setDevice("mobile")}>Mobile</button><button type="button" onClick={()=>setDevice("desktop")}>Desktop</button>
 <label>Layout <select value={layout} onChange={e=>setLayout(e.target.value)}>{widgetLayouts.map(l=><option key={l} value={l}>{l}</option>)}</select></label>
 <button type="button" onClick={()=>setTitles(!titles)}>Toggle titles</button><button type="button" onClick={()=>setGap(20)}>Increase gap</button>
 </div><div className="rt-widget-studio"><section className="rt-widget-canvas" aria-label="Preview canvas"><StorefrontCanvas settings={settings} device={device} videos={videos}/></section><section className="rt-widget-inspector"><h2>Settings</h2><p>Actual layout preview component using fixture data.</p></section></div>
 <div className="rt-library-grid">{videos.map(v=><article className="rt-video-card" key={v.id}><LibraryPoster href={"#"+v.handle} title={v.title} platform="shopify" cover="" source="/fixture.mp4"/><div className="rt-card-meta"><div className="rt-video-title"><a href={"#"+v.handle}>{v.title}</a></div></div></article>)}</div></main>;
}
const root=document.getElementById("root");
if(root)createRoot(root).render(<Fixture/>);
