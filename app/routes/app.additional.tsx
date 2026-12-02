import {reserveUsage} from "../reeltap/quota.server";
import {useState} from "react";
import type {LoaderFunctionArgs,ActionFunctionArgs} from "react-router";
import {useFetcher,useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import {browseVideos} from "../reeltap/library.server";
import {listWidgets,saveWidget,removeWidget} from "../reeltap/widget.server";
import {listPlaylists,playlistView} from "../reeltap/shopify-content.server";
import {widgetDefaults,widgetLayouts,normalizeWidget,contrast} from "../reeltap/widget.mjs";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request),key=process.env.SHOPIFY_API_KEY;
  const [presets,videos,playlists]=await Promise.all([listWidgets(admin),browseVideos(admin,new URLSearchParams({status:"published"})),listPlaylists(admin)]);
  const editor=(template:string)=>key?"https://"+session.shop+"/admin/themes/current/editor?template="+template+"&addAppBlockId="+encodeURIComponent(key+"/watch-shop")+"&target=newAppsSection":null;
  return {presets,videos:videos.videos.slice(0,8),playlists:playlists.nodes.map(playlistView),home:editor("index"),product:editor("product"),page:editor("page")};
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
function Builder({preset,videos,playlists,onClose}:{preset:Preset|null;videos:Awaited<ReturnType<typeof loader>>["videos"];playlists:Awaited<ReturnType<typeof loader>>["playlists"];onClose:()=>void}){
  const f=useFetcher<typeof action>(),[title,setTitle]=useState(preset?.title||""),[handle,setHandle]=useState(preset?.handle||""),[s,setS]=useState<Settings>(preset?.settings||normalizeWidget(widgetDefaults)),[device,setDevice]=useState("mobile"),[confirm,setConfirm]=useState(false);
  const patch=<K extends keyof Settings>(key:K,value:Settings[K])=>setS(old=>({...old,[key]:value}));
  const ok=contrast(s.text,s.background)>=4.5,cols=Number(device==="mobile"?s.mobile:s.desktop),accentText=contrast(s.accent,"#ffffff")>=4.5?"#ffffff":"#000000";
  const preview=videos.filter(v=>!s.playlist||playlists.find(p=>p.handle===s.playlist)?.videos.includes(v.id));
  const shown=preview.length?preview:Array.from({length:6},(_,i)=>({id:"placeholder-"+i,title:"Video "+(i+1),cover:""}));
  const grid=["gallery","feed","reviews","look","pdp"].includes(s.layout),round=s.layout==="stories",hero=["hero","banner"].includes(s.layout);
  return <s-section heading={preset?"Edit widget preset":"Create widget preset"}>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,290px),1fr))",gap:24,alignItems:"start"}}>
      <s-stack gap="base">
        <s-stack direction="inline" gap="base"><s-button variant={device==="mobile"?"primary":"secondary"} onClick={()=>setDevice("mobile")}>Mobile</s-button><s-button variant={device==="desktop"?"primary":"secondary"} onClick={()=>setDevice("desktop")}>Desktop</s-button></s-stack>
        <div style={{background:"#e8e8e8",padding:12,borderRadius:12}}><div style={{maxWidth:device==="mobile"?360:s.maxWidth,margin:"auto",padding:s.padding,background:s.background,color:s.text,borderRadius:8,overflow:"hidden"}}>
          <h3 style={{margin:"0 0 12px"}}>{s.heading}</h3>
          <div style={{display:grid?"grid":"flex",gridTemplateColumns:device==="mobile"?"repeat(2,minmax(0,1fr))":"repeat(4,minmax(0,1fr))",gap:s.gap,overflow:"hidden"}}>{shown.slice(0,Math.min(s.limit,8)).map(v=><div key={v.id} style={{minWidth:0,flex:round?"0 0 62px":hero?"0 0 85%":grid?"auto":"0 0 calc((100% - "+((cols-1)*s.gap)+"px)/"+cols+")"}}><div style={{position:"relative",display:"grid",placeItems:"center",aspectRatio:round?"1":hero?"16/9":s.ratio,borderRadius:round?"50%":s.radius,background:"#353535",overflow:"hidden"}}>{v.cover&&<img src={v.cover} alt="" style={{position:"absolute",width:"100%",height:"100%",objectFit:"cover"}}/>}<span style={{position:"relative",background:s.accent,color:accentText,borderRadius:30,padding:"8px 12px"}}>▶</span>{s.showCTA&&!round&&<span style={{position:"absolute",bottom:6,background:s.accent,color:accentText,fontSize:11,padding:4,borderRadius:4}}>Shop now</span>}</div>{s.showTitle&&<div style={{fontSize:12,overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis",paddingTop:4}}>{v.title}</div>}</div>)}</div>
        </div></div>
        {s.layout==="recent"&&<s-banner tone="info">Recently watched uses eligible videos from this placement and the shopper’s consented same-tab history.</s-banner>}{s.layout==="pdp"&&<s-banner tone="info">Place this gallery on a product page. It does not replace the theme’s existing media gallery.</s-banner>}<s-text>Layout preview using available published covers. Actual theme typography and player behavior are verified in the theme editor.</s-text>
        {!ok&&<s-banner tone="critical">Text contrast must be at least 4.5:1.</s-banner>}
      </s-stack>
      <s-stack gap="base">
        <s-text-field label="Preset name" value={title} onInput={e=>setTitle(e.currentTarget.value)}/>
        <s-text-field label="Preset handle" value={handle} disabled={Boolean(preset)} onInput={e=>setHandle(e.currentTarget.value)} placeholder="homepage-reels"/>
        <s-text-field label="Heading" value={s.heading} onInput={e=>patch("heading",e.currentTarget.value)}/>
        <s-select label="Theme cart integration" value={s.cartAdapter} onChange={e=>patch("cartAdapter",e.currentTarget.value)}><s-option value="dawn">Dawn-style drawer and count</s-option><s-option value="events">Theme cart refresh events only</s-option><s-option value="custom">ReelTap integration event only</s-option></s-select>
        <s-select label="Layout" value={s.layout} onChange={e=>patch("layout",e.currentTarget.value)}>{widgetLayouts.map(l=><s-option key={l} value={l}>{labels[l]}</s-option>)}</s-select>
        <s-select label="Playlist" value={s.playlist} onChange={e=>patch("playlist",e.currentTarget.value)}><s-option value="">All videos</s-option>{playlists.map(p=><s-option key={p.id} value={p.handle}>{p.title}</s-option>)}</s-select>
        <s-stack direction="inline" gap="base"><s-select label="Mobile cards" value={s.mobile} onChange={e=>patch("mobile",e.currentTarget.value)}>{["1.25","2","2.25","3.25","4"].map(v=><s-option key={v} value={v}>{v}</s-option>)}</s-select><s-select label="Desktop cards" value={s.desktop} onChange={e=>patch("desktop",e.currentTarget.value)}>{["3.25","4","5.25","6","8"].map(v=><s-option key={v} value={v}>{v}</s-option>)}</s-select><s-select label="Aspect ratio" value={s.ratio} onChange={e=>patch("ratio",e.currentTarget.value)}>{["9/16","3/4","1/1","16/9"].map(v=><s-option key={v} value={v}>{v}</s-option>)}</s-select></s-stack>
        {(["radius","gap","padding","maxWidth","limit"] as const).map(k=><label key={k} style={{display:"grid",gap:4}}>{k==="maxWidth"?"Maximum width (px)":k==="limit"?"Video limit":k==="radius"?"Corner radius":k==="gap"?"Spacing":"Section padding"} · {s[k]}<input type="range" min={k==="maxWidth"?320:k==="gap"?4:k==="limit"?1:0} max={k==="maxWidth"?1920:k==="padding"?48:k==="limit"?25:24} step={k==="maxWidth"?40:1} value={s[k]} onChange={e=>patch(k,Number(e.target.value))}/></label>)}
        <s-stack direction="inline" gap="base">{(["accent","background","text"] as const).map(k=><label key={k}>{k} <input type="color" value={s[k]} onChange={e=>patch(k,e.target.value)}/></label>)}</s-stack>
        {(["autoplay","previews","showTitle","showCTA","autoNext","experiment","prefetch","miniplayer","assisted","heroMotion"] as const).map(k=><s-checkbox key={k} label={{autoplay:"Autoplay active native video",previews:"Muted previews when visible",showTitle:"Show video titles",showCTA:"Show shopping label",autoNext:"Advance after video ends",experiment:"Test Shop now vs Watch & Shop (consented sessions)",prefetch:"Preload next native video metadata",miniplayer:"Allow native video mini-player",assisted:"Measure consented same-tab assisted checkouts",heroMotion:"Loop muted native video in hero (with pause control)"}[k]} checked={s[k]} onChange={e=>patch(k,e.currentTarget.checked)}/>)}
        <s-stack direction="inline" gap="base"><s-button variant="primary" disabled={!ok||!title||!handle||f.state!=="idle"} onClick={()=>f.submit({intent:"save",title,handle,config:JSON.stringify(s),new:String(!preset)},{method:"POST"})}>Save preset</s-button><s-button onClick={onClose}>Close</s-button>{preset&&<s-button onClick={()=>setConfirm(true)}>Delete</s-button>}</s-stack>
        {confirm&&preset&&<s-banner tone="warning">Delete this preset? Existing blocks revert to their local settings. <s-button onClick={()=>f.submit({intent:"delete",handle},{method:"POST"})}>Confirm</s-button></s-banner>}
        {f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}
      </s-stack>
    </div>
  </s-section>;
}
export default function Widgets(){
  const {presets,videos,playlists,home,product,page}=useLoaderData<typeof loader>(),[editing,setEditing]=useState<string|null>(null);
  const current=presets.items.find(p=>p.handle===editing);
  return <s-page heading="Widgets"><s-button slot="primary-action" variant="primary" onClick={()=>setEditing("new")}>Create widget</s-button>
    <s-section heading="Widget presets">{presets.more&&<s-banner tone="info">Showing the first 50 presets.</s-banner>}
      {presets.items.length?<s-table><s-table-header-row><s-table-header>Name</s-table-header><s-table-header>Handle</s-table-header><s-table-header>Layout</s-table-header></s-table-header-row><s-table-body>{presets.items.map(p=><s-table-row key={p.id}><s-table-cell><s-button variant="tertiary" onClick={()=>setEditing(p.handle)}>{p.title}</s-button></s-table-cell><s-table-cell>{p.handle}</s-table-cell><s-table-cell>{labels[p.settings.layout]}</s-table-cell></s-table-row>)}</s-table-body></s-table>:<s-paragraph>Create a reusable preset, then place it using the theme editor.</s-paragraph>}
    </s-section>
    {(editing==="new"||current)&&<Builder key={editing} preset={current||null} videos={videos} playlists={playlists} onClose={()=>setEditing(null)}/>}
    <s-section heading="Place a widget"><s-paragraph>Add a ReelTap block, enter the saved preset handle, preview and save the theme. Local block settings work without a preset.</s-paragraph><s-stack direction="inline" gap="base">{home&&<s-button href={home} target="_blank">Home page</s-button>}{product&&<s-button href={product} target="_blank">Product page</s-button>}{page&&<s-button href={page} target="_blank">Content page</s-button>}</s-stack></s-section>
  </s-page>;
}
