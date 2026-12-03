import {reserveUsage} from "../reeltap/quota.server";
import {randomUUID} from "node:crypto";
import {presetHandle} from "../reeltap/ux.mjs";
import WidgetPreview from "../reeltap/WidgetPreview";
import {createElement,useEffect,useRef,useState} from "react";
import type {LoaderFunctionArgs,ActionFunctionArgs} from "react-router";
import {useFetcher,useLoaderData,useBlocker} from "react-router";
import {useAppBridge} from "@shopify/app-bridge-react";
import {authenticate} from "../shopify.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import {browseVideos} from "../reeltap/library.server";
import {listWidgets,saveWidget,removeWidget} from "../reeltap/widget.server";
import {listPlaylists,playlistView} from "../reeltap/shopify-content.server";
import {widgetDefaults,widgetLayouts,normalizeWidget,contrast} from "../reeltap/widget.mjs";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request),key=process.env.SHOPIFY_API_KEY;
  const [presets,videos,playlists]=await Promise.all([listWidgets(admin),browseVideos(admin,new URLSearchParams({status:"published"})),listPlaylists(admin)]);
  const lists=playlists.nodes.map(playlistView);
  const editor=(template:string)=>key?"https://"+session.shop+"/admin/themes/current/editor?template="+template+"&addAppBlockId="+encodeURIComponent(key+"/watch-shop")+"&target=newAppsSection":null;
  return {suffix:randomUUID().slice(0,8),presets,videos:videos.videos.slice(0,8),playlists:lists,home:editor("index"),product:editor("product"),page:editor("page")};
}
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request),f=await request.formData(),v=(k:string)=>String(f.get(k)||"");
  try{
    if(v("intent")==="delete"){await removeWidget(admin,v("handle"));return {error:false,message:"Preset removed. Blocks revert to their local settings."};}
    if(v("intent")!=="save")throw new Error("Unknown action.");
    await requireActivePlan(admin,session.shop);
    if(v("new")==="true")await reserveUsage(admin,session.shop,"widgets");
    await saveWidget(admin,v("handle"),v("title"),JSON.parse(v("config")),v("new")==="true");
    return {error:false,message:"Preset saved. Place it in a ReelTap app block by entering its handle."};
  }catch(e){return {error:true,message:e instanceof Error?e.message:"Could not save preset."};}
}
type Preset=Awaited<ReturnType<typeof listWidgets>>["items"][number];
type Settings=ReturnType<typeof normalizeWidget>;
const labels:Record<string,string>={carousel:"Carousel",gallery:"Gallery",feed:"Watch & Shop",stories:"Stories",floating:"Floating",banner:"Banner",reviews:"Video reviews",look:"Shop the look",sticky:"Sticky video",hero:"Video hero",recent:"Recently watched",pdp:"Product video gallery"};
const categories=[{name:"Carousel",layouts:["carousel","recent"]},{name:"Stories",layouts:["stories"]},{name:"Video gallery",layouts:["gallery","feed","reviews","look","pdp"]},{name:"Floating player",layouts:["floating","sticky"]},{name:"Video hero",layouts:["hero","banner"]}];
function LayoutArt({layout}:{layout:string}){
 const circles=layout==="stories",hero=["hero","banner"].includes(layout),floating=["floating","sticky"].includes(layout),gallery=["gallery","feed","reviews","look","pdp"].includes(layout);
 return <svg viewBox="0 0 140 78" aria-hidden="true"><rect x="1" y="1" width="138" height="76" rx="6" fill="#f1f2f3"/>{circles?[0,1,2,3].map(i=><circle key={i} cx={19+i*34} cy="39" r="13" fill="#a7b0aa"/>):floating?<><rect x="9" y="14" width="120" height="6" rx="2" fill="#c5cac6"/><rect x="9" y="27" width="70" height="6" rx="2" fill="#c5cac6"/><rect x="94" y="23" width="37" height="46" rx="5" fill="#65746b"/></>:hero?<><rect x="8" y="8" width="124" height="62" rx="5" fill="#65746b"/><path d="M64 29 L80 39 L64 49Z" fill="white"/></>:gallery?[0,1,2,3,4,5].map(i=><rect key={i} x={9+i%3*43} y={9+Math.floor(i/3)*32} width="36" height="27" rx="4" fill="#a7b0aa"/>):[0,1,2,3].map(i=><rect key={i} x={8+i*34} y="12" width="28" height="54" rx="4" fill="#a7b0aa"/> )}</svg>;
}
type BuilderProps={preset:Preset|null;videos:Awaited<ReturnType<typeof loader>>["videos"];playlists:Awaited<ReturnType<typeof loader>>["playlists"];suffix:string;links:{home:string|null;product:string|null;page:string|null};onClose:()=>void};
function Builder({preset,videos,playlists,suffix,links,onClose}:BuilderProps){
 const f=useFetcher<typeof action>(),shopify=useAppBridge(),[title,setTitle]=useState(preset?.title||""),[handle,setHandle]=useState(preset?.handle||""),[s,setS]=useState<Settings>(preset?.settings||normalizeWidget({...widgetDefaults,inheritTheme:true})),[device,setDevice]=useState("mobile"),[confirm,setConfirm]=useState(false),[step,setStep]=useState(preset?2:0),[saved,setSaved]=useState(Boolean(preset)),[previous,setPrevious]=useState<typeof f.data>();
 const patch=<K extends keyof Settings>(key:K,value:Settings[K])=>setS(old=>({...old,[key]:value}));
 const [stableSuffix]=useState(suffix),[persisted,setPersisted]=useState(()=>JSON.stringify([preset?.title||"",preset?.settings||normalizeWidget({...widgetDefaults,inheritTheme:true}),preset?.handle||""])),[submitted,setSubmitted]=useState<{handle:string;snapshot:string;savedSnapshot:string}|null>(null),[closeConfirm,setCloseConfirm]=useState(false),[copyResult,setCopyResult]=useState("");
 const actualHandle=handle||presetHandle(title,stableSuffix),snapshot=JSON.stringify([title,s,handle]),dirty=snapshot!==persisted;
 const ok=contrast(s.text,s.background)>=4.5,cols=Number(device==="mobile"?s.mobile:s.desktop),accentText=contrast(s.accent,"#ffffff")>=4.5?"#ffffff":"#000000";
 const sourceFetcher=useFetcher<{handle:string;videos:typeof videos;error?:string}>(),requested=useRef("");
 const sourceLoad=sourceFetcher.load;
 useEffect(()=>{if(!s.playlist){requested.current="";return;}if(requested.current===s.playlist)return;requested.current=s.playlist;sourceLoad("/app/widget-source?handle="+encodeURIComponent(s.playlist));},[s.playlist,sourceLoad]);
 const sourceLoading=Boolean(s.playlist)&&sourceFetcher.state!=="idle";
 const sourceMatches=sourceFetcher.data?.handle===s.playlist;
 const preview=s.playlist?(sourceMatches?sourceFetcher.data?.videos||[]:[]):videos;
 const selectedPlaylist=playlists.find(p=>p.handle===s.playlist);
 const ordered=selectedPlaylist?[...preview].sort((a,b)=>selectedPlaylist.videos.indexOf(a.id)-selectedPlaylist.videos.indexOf(b.id)):preview;
 const shown=ordered.length?ordered:Array.from({length:6},(_,i)=>({id:"placeholder-"+i,handle:"",title:"Sample video "+(i+1),cover:""}));
 const grid=["gallery","feed","reviews","look","pdp"].includes(s.layout),round=s.layout==="stories",hero=["hero","banner"].includes(s.layout),float=["floating","sticky"].includes(s.layout);
 const busy=f.state!=="idle",blocker=useBlocker(dirty||busy);
 useEffect(()=>{void(dirty?shopify.saveBar.show("reeltap-widget-save"):shopify.saveBar.hide("reeltap-widget-save")).catch(()=>{});},[dirty,shopify]);
 useEffect(()=>()=>{void shopify.saveBar.hide("reeltap-widget-save").catch(()=>{});},[shopify]);
 useEffect(()=>{if(!dirty)return;const listener=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};window.addEventListener("beforeunload",listener);return()=>window.removeEventListener("beforeunload",listener);},[dirty]);
 if(!busy&&f.data&&f.data!==previous){setPrevious(f.data);if(!f.data.error&&f.data.message.startsWith("Preset saved")&&submitted){setSaved(true);setHandle(submitted.handle);setPersisted(submitted.savedSnapshot);if(snapshot===submitted.snapshot)setStep(3);}setSubmitted(null);}
 const submit=()=>{if(busy)return;setSubmitted({handle:actualHandle,snapshot,savedSnapshot:JSON.stringify([title,s,actualHandle])});f.submit({intent:"save",title,handle:actualHandle,config:JSON.stringify(s),new:String(!saved)},{method:"POST"});};
 const close=()=>{if(busy)return;if(dirty)setCloseConfirm(true);else onClose();};
 const playbackKeys=["autoplay","previews","showTitle","showCTA","autoNext","miniplayer","heroMotion"] as const;
 const advancedKeys=["experiment","prefetch","assisted"] as const;
 const checkboxLabels={autoplay:"Autoplay native videos",previews:"Muted card previews",showTitle:"Video titles",showCTA:"Shopping label",autoNext:"Advance after playback",miniplayer:"Allow mini-player",heroMotion:"Loop native hero video",experiment:"CTA experiment (consented sessions)",prefetch:"Preload next video's metadata",assisted:"Measure consented assisted checkouts"};
 return <s-section heading={preset?"Edit widget":"Create widget"}>{createElement("ui-save-bar",{id:"reeltap-widget-save"},createElement("button",{variant:"primary",disabled:busy||!ok||!title.trim(),onClick:submit} as {variant:string;disabled:boolean;onClick:()=>void},"Save"),createElement("button",{disabled:busy,onClick:()=>setCloseConfirm(true)},"Discard"))}{blocker.state==="blocked"&&<s-banner tone="warning">Unsaved widget changes. <s-button onClick={()=>blocker.reset()}>Keep editing</s-button><s-button disabled={busy} onClick={()=>{void shopify.saveBar.hide("reeltap-widget-save").catch(()=>{});blocker.proceed();}}>Discard and leave</s-button></s-banner>}
 <div className="rt-wizard-progress" aria-label="Widget creation steps">{["Layout","Content","Customize","Place"].map((label,i)=><button key={label} type="button" aria-current={step===i?"step":undefined} disabled={busy||(i===3&&(!saved||dirty))} onClick={()=>setStep(i)}><span>{i+1}</span>{label}</button>)}</div>
 <div className="rt-widget-studio">
 <section className="rt-widget-canvas" aria-label="Widget preview">
 <div className="rt-section-head"><h3>Preview</h3><div className="rt-toolbar">{["mobile","desktop"].map(d=><button key={d} type="button" className="rt-tab-button" aria-pressed={device===d} onClick={()=>setDevice(d)}>{d==="mobile"?"Mobile":"Desktop"}</button>)}</div></div>
 <div className="rt-device-frame" style={{maxWidth:device==="mobile"?360:s.maxWidth}}><div style={{padding:s.padding,background:s.inheritTheme?"#fff":s.background,color:s.inheritTheme?"#171717":s.text,overflow:"hidden"}}><h3>{s.heading}</h3>
 <div style={{display:grid?"grid":"flex",gridTemplateColumns:device==="mobile"?"repeat(2,minmax(0,1fr))":"repeat(4,minmax(0,1fr))",gap:s.gap,overflow:"hidden",justifyContent:float?"flex-end":"start"}}>{shown.slice(0,float?1:Math.min(s.limit,8)).map(v=><div key={v.id} style={{minWidth:0,flex:float?"0 0 92px":round?"0 0 72px":hero?"0 0 100%":grid?"auto":"0 0 calc((100% - "+((cols-1)*s.gap)+"px)/"+cols+")"}}>{v.handle?<WidgetPreview video={v.handle} title={v.title}><span className="rt-widget-poster" style={{aspectRatio:round?"1":hero?(device==="mobile"?"9/12":"16/9"):s.ratio,borderRadius:round?"50%":s.radius}}>{v.cover&&<img src={v.cover} alt=""/>}<span className="rt-preview-play" style={{background:s.accent,color:accentText}}>▶</span>{s.showCTA&&!round&&<span className="rt-preview-cta" style={{background:s.accent,color:accentText}}>Shop now</span>}</span></WidgetPreview>:<span className="rt-widget-poster" style={{aspectRatio:round?"1":hero?(device==="mobile"?"9/12":"16/9"):s.ratio,borderRadius:round?"50%":s.radius}}>{v.cover&&<img src={v.cover} alt=""/>}<span className="rt-preview-play" style={{background:s.accent,color:accentText}}>▶</span>{s.showCTA&&!round&&<span className="rt-preview-cta" style={{background:s.accent,color:accentText}}>Shop now</span>}</span>}{s.showTitle&&<div className="rt-preview-caption">{v.title}</div>}</div>)}</div></div></div>
 {sourceLoading?<s-spinner accessibilityLabel="Loading selected playlist"/>:sourceMatches&&sourceFetcher.data?.error?<s-banner tone="warning">{sourceFetcher.data.error}</s-banner>:null}<p className="rt-muted">{preview.length?"Published covers in the selected source.":sourceLoading?"Loading selected playlist — sample cards shown temporarily.":"Sample cards — no published previews available for this selection."} Verify actual theme rendering in Shopify.</p>
 </section>
 <section className="rt-widget-inspector" aria-label="Widget settings">
 {step===0&&<s-stack gap="base"><h3>Choose a layout</h3><div className="rt-template-grid">{categories.map(category=><button key={category.name} type="button" className="rt-template-tile" aria-pressed={category.layouts.includes(s.layout)} onClick={()=>patch("layout",category.layouts[0])}><LayoutArt layout={category.layouts[0]}/><strong>{category.name}</strong></button>)}</div><s-select label="All layout variants" value={s.layout} onChange={e=>patch("layout",e.currentTarget.value)}>{widgetLayouts.map(l=><s-option key={l} value={l}>{labels[l]}</s-option>)}</s-select><s-button variant="primary" onClick={()=>setStep(1)}>Choose content</s-button></s-stack>}
 {step===1&&<s-stack gap="base"><s-text-field label="Widget name" value={title} onInput={e=>setTitle(e.currentTarget.value)}/><s-select label="Content source" value={s.playlist} onChange={e=>patch("playlist",e.currentTarget.value)}><s-option value="">All published videos</s-option>{playlists.map(p=><s-option key={p.id} value={p.handle}>{p.title}</s-option>)}</s-select>{s.layout==="pdp"&&<s-paragraph>Product gallery automatically uses the current product. Place it on a product page.</s-paragraph>}{s.layout==="recent"&&<s-paragraph>Recently watched uses eligible same-tab history with preferences permission.</s-paragraph>}<s-text-field label="Storefront heading" value={s.heading} onInput={e=>patch("heading",e.currentTarget.value)}/><s-button variant="primary" disabled={!title.trim()} onClick={()=>setStep(2)}>Customize</s-button></s-stack>}
 {step===2&&<s-stack gap="base"><h3>Appearance</h3><s-text-field label="Widget name" value={title} onInput={e=>setTitle(e.currentTarget.value)}/><s-text-field label="Heading" value={s.heading} onInput={e=>patch("heading",e.currentTarget.value)}/><s-checkbox label="Inherit theme text and background" checked={s.inheritTheme} onChange={e=>patch("inheritTheme",e.currentTarget.checked)}/>
 <div className="rt-numeric-fields"><s-select label="Mobile cards" value={s.mobile} onChange={e=>patch("mobile",e.currentTarget.value)}>{["1.25","2","2.25","3.25","4"].map(v=><s-option key={v} value={v}>{v}</s-option>)}</s-select><s-select label="Desktop cards" value={s.desktop} onChange={e=>patch("desktop",e.currentTarget.value)}>{["3.25","4","5.25","6","8"].map(v=><s-option key={v} value={v}>{v}</s-option>)}</s-select></div>
 <details className="rt-disclosure"><summary>Layout & spacing</summary><s-stack gap="base"><s-select label="Aspect ratio" value={s.ratio} onChange={e=>patch("ratio",e.currentTarget.value)}>{["9/16","3/4","1/1","16/9"].map(v=><s-option key={v} value={v}>{v}</s-option>)}</s-select>{(["radius","gap","padding","maxWidth","limit"] as const).map(k=><label key={k} className="rt-range-label">{k==="maxWidth"?"Maximum width (px)":k==="limit"?"Video limit":k==="radius"?"Corner radius":k==="gap"?"Spacing":"Section padding"} · {s[k]}<input type="range" min={k==="maxWidth"?320:k==="gap"?4:k==="limit"?1:0} max={k==="maxWidth"?1920:k==="padding"?48:k==="limit"?25:24} step={k==="maxWidth"?40:1} value={s[k]} onChange={e=>patch(k,Number(e.target.value))}/></label>)}</s-stack></details>
 <details className="rt-disclosure"><summary>Colors</summary><div className="rt-toolbar">{(["accent","background","text"] as const).map(k=><label key={k} className="rt-color-field">{k}<input type="color" value={s[k]} onChange={e=>patch(k,e.target.value)}/></label>)}</div>{!ok&&<s-banner tone="critical">Saved text and background must have 4.5:1 contrast.</s-banner>}</details>
 <details className="rt-disclosure"><summary>Playback & shopping</summary><s-stack gap="base">{playbackKeys.map(k=><s-checkbox key={k} label={checkboxLabels[k]} checked={s[k]} onChange={e=>patch(k,e.currentTarget.checked)}/>)}</s-stack></details>
 <details className="rt-disclosure"><summary>Advanced settings</summary><s-stack gap="base"><s-text-field label="Preset handle" value={actualHandle} disabled={saved} onInput={e=>setHandle(e.currentTarget.value)}/><s-select label="Theme cart integration" value={s.cartAdapter} onChange={e=>patch("cartAdapter",e.currentTarget.value)}><s-option value="dawn">Dawn-style drawer and count</s-option><s-option value="events">Theme cart refresh events only</s-option><s-option value="custom">ReelTap integration event only</s-option></s-select>{advancedKeys.map(k=><s-checkbox key={k} label={checkboxLabels[k]} checked={s[k]} onChange={e=>patch(k,e.currentTarget.checked)}/>)}</s-stack></details>
 <s-button variant="primary" disabled={!ok||!title.trim()||busy} onClick={submit}>Save and place widget</s-button></s-stack>}
 {step===3&&<s-stack gap="base"><h3>Place in your store</h3><s-paragraph>Saved preset: {actualHandle}. Add a ReelTap block in Shopify and enter this handle. Preview before saving the theme.</s-paragraph><s-button onClick={()=>navigator.clipboard.writeText(actualHandle).then(()=>setCopyResult("Copied"),()=>setCopyResult("Copy failed — select the handle manually."))}>Copy preset handle</s-button>{copyResult&&<s-text>{copyResult}</s-text>}{links.home&&<s-button href={links.home} target="_blank">Add to home page</s-button>}{links.product&&<s-button href={links.product} target="_blank">Add to product page</s-button>}{links.page&&<s-button href={links.page} target="_blank">Add to content page</s-button>}<s-button onClick={close}>Return to widgets</s-button></s-stack>}
 <div className="rt-section-head"><s-button disabled={busy} onClick={()=>step>0?setStep(step-1):close()}>{step>0?"Back":"Close"}</s-button>{saved&&<s-button disabled={busy} onClick={()=>setConfirm(true)}>Delete</s-button>}</div>
 {closeConfirm&&<s-banner tone="warning">Discard unsaved changes? <s-button onClick={onClose}>Discard</s-button><s-button onClick={()=>setCloseConfirm(false)}>Keep editing</s-button></s-banner>}{confirm&&saved&&<s-banner tone="warning">Delete this preset? Blocks revert to their local settings. <s-button disabled={busy} onClick={()=>f.submit({intent:"delete",handle:actualHandle},{method:"POST"})}>Confirm deletion</s-button><s-button onClick={()=>setConfirm(false)}>Cancel</s-button></s-banner>}
 {f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}
 </section></div></s-section>;
}
export default function Widgets(){
 const {presets,videos,playlists,home,product,page,suffix}=useLoaderData<typeof loader>(),[editing,setEditing]=useState<string|null>(null);
 const current=presets.items.find(p=>p.handle===editing);
 return <s-page heading="Widgets" inlineSize="large">{!editing&&<s-button slot="primary-action" variant="primary" onClick={()=>setEditing("new")}>Create widget</s-button>}
 {(editing==="new"||current)?<Builder key={editing} preset={current||null} videos={videos} playlists={playlists} suffix={suffix} links={{home,product,page}} onClose={()=>setEditing(null)}/>:<s-section heading="Your widgets">{presets.more&&<s-banner tone="info">Showing the first 50 presets.</s-banner>}{presets.items.length?<div className="rt-template-grid rt-widget-list">{presets.items.map(p=><button key={p.id} className="rt-template-tile" type="button" onClick={()=>setEditing(p.handle)}><LayoutArt layout={p.settings.layout}/><strong>{p.title}</strong><span>{labels[p.settings.layout]}</span></button>)}</div>:<div className="rt-empty"><h3>Create your first widget</h3><p>Choose a layout, select videos and preview your placement.</p><s-button variant="primary" onClick={()=>setEditing("new")}>Choose a template</s-button></div>}</s-section>}
 </s-page>;
}
