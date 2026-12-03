import WorkspaceNav from "../reeltap/WorkspaceNav";
import {mediaByIds} from "../reeltap/library.server";
import {safeCover} from "../reeltap/library.mjs";
import {shiftItem,presetHandle} from "../reeltap/ux.mjs";
import {randomBytes} from "node:crypto";
import MediaPicker from "../reeltap/MediaPicker";
import {requireActivePlan} from "../reeltap/pricing.server";
import { useAppBridge } from "@shopify/app-bridge-react";
import { useState,useEffect,createElement } from "react";
import type { ActionFunctionArgs,LoaderFunctionArgs } from "react-router";
import { useFetcher,useLoaderData,useBlocker } from "react-router";
import { authenticate } from "../shopify.server";
import { listPlaylists,playlistView,listVideos,videoView,savePlaylist,deletePlaylist,smartVideos } from "../reeltap/shopify-content.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin}=await authenticate.admin(request);
  const playlists=await listPlaylists(admin);
  const videos=[] as ReturnType<typeof videoView>[];
  let cursor:string|null=null,more=false;
  for(let i=0;i<5;i++){
    const page=await listVideos(admin,cursor);
    videos.push(...page.nodes.map(videoView));more=page.pageInfo.hasNextPage;
    if(!more||!page.pageInfo.endCursor)break;
    cursor=page.pageInfo.endCursor;
  }
  const lists=playlists.nodes.map(playlistView),ids=new Set(lists.flatMap(p=>p.videos.slice(0,3)));const samples=videos.filter(v=>ids.has(v.id)),media=await mediaByIds(admin,samples.flatMap(v=>[v.thumbnail,v.fileId]));const covers=Object.fromEntries(samples.map(v=>[v.id,safeCover(media.get(v.thumbnail)?.image?.url)||safeCover(media.get(v.fileId)?.preview?.image?.url)||v.socialCover]));return {playlists:lists,videos,covers,more,morePlaylists:playlists.pageInfo.hasNextPage,suffix:randomBytes(4).toString("hex")};
}
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request),f=await request.formData(),v=(k:string)=>String(f.get(k)||"");
  try{
    if(v("intent")==="delete"){await deletePlaylist(admin,v("handle"));return {error:false,message:"Playlist removed. Videos retained."};}
    if(v("intent")!=="save")throw new Error("Unknown action.");
    await requireActivePlan(admin,session.shop);
    const videos:unknown=JSON.parse(v("videos"));
    if(!Array.isArray(videos)||videos.some(id=>typeof id!=="string"))throw new Error("Invalid video list.");
    const kind=v("rule")||"manual",value=v("ruleValue");
    const ids=kind==="manual"?videos:await smartVideos(admin,session.shop,kind,value);
    await savePlaylist(admin,v("handle"),v("title"),ids,v("new")==="true",kind,value);
    return {error:false,message:"Playlist saved."};
  }catch(error){return {error:true,message:error instanceof Error?error.message:"Could not save playlist."};}
}
type Video=ReturnType<typeof videoView>;
type Playlist=ReturnType<typeof playlistView>;
function Editor({playlist,videos,suffix,onCancel}:{playlist:Playlist|null;videos:Video[];suffix:string;onCancel:()=>void}){
  const f=useFetcher<typeof action>(),[title,setTitle]=useState(playlist?.title||""),[handle,setHandle]=useState(playlist?.handle||""),[ids,setIds]=useState(playlist?.videos||[]),[choice,setChoice]=useState(""),[confirm,setConfirm]=useState(false);
  const busy=f.state!=="idle",shopify=useAppBridge();
  const [dragId,setDragId]=useState<string|null>(null);
  const [browse,setBrowse]=useState(false),[extraNames,setExtraNames]=useState<Record<string,string>>({});
  const [rule,setRule]=useState(playlist?.rule||"manual"),[ruleValue,setRuleValue]=useState(playlist?.ruleValue||"");
  const [stableSuffix]=useState(suffix),actualHandle=handle||presetHandle(title,stableSuffix);
  const snapshot=JSON.stringify([title,actualHandle,ids,rule,ruleValue]),[saved,setSaved]=useState(snapshot),[submitted,setSubmitted]=useState<{snapshot:string;previous:typeof f.data}|null>(null),[exists,setExists]=useState(Boolean(playlist)),[discardConfirm,setDiscardConfirm]=useState(false);
  if(!busy&&f.data&&submitted&&f.data!==submitted.previous){if(!f.data.error){setSaved(submitted.snapshot);setHandle((JSON.parse(submitted.snapshot) as [string,string])[1]);setExists(true);}setSubmitted(null);}
  const dirty=snapshot!==saved,blocker=useBlocker(dirty||busy);
  useEffect(()=>{void(dirty?shopify.saveBar.show("reeltap-playlist-save"):shopify.saveBar.hide("reeltap-playlist-save")).catch(()=>{});},[dirty,shopify]);
  useEffect(()=>()=>{void shopify.saveBar.hide("reeltap-playlist-save").catch(()=>{});},[shopify]);
  useEffect(()=>{if(!dirty&&!busy)return;const listener=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};window.addEventListener("beforeunload",listener);return()=>window.removeEventListener("beforeunload",listener);},[dirty,busy]);
  const submit=()=>{if(busy||!title.trim()||!actualHandle.trim())return;setSubmitted({snapshot,previous:f.data});f.submit({intent:"save",title,handle:actualHandle,videos:JSON.stringify(ids),new:String(!exists),rule,ruleValue},{method:"POST"});};
  const close=()=>{if(busy)return;if(dirty)setDiscardConfirm(true);else onCancel();};
  const names=new Map([...videos.map(v=>[v.id,v.title+(v.published?"":" (draft)")] as const),...Object.entries(extraNames)]);
  const move=(i:number,by:number)=>setIds(old=>shiftItem(old,i,i+by));
  return <s-section heading={exists?"Edit playlist":"Create playlist"}>{createElement("ui-save-bar",{id:"reeltap-playlist-save"},createElement("button",{variant:"primary",disabled:busy||!title.trim()||!actualHandle.trim(),onClick:submit} as {variant:string;disabled:boolean;onClick:()=>void},"Save"),createElement("button",{disabled:busy,onClick:()=>setDiscardConfirm(true)},"Discard"))}{blocker.state==="blocked"&&<s-banner tone="warning">Unsaved playlist changes. <s-button onClick={()=>blocker.reset()}>Keep editing</s-button><s-button disabled={busy} onClick={()=>{void shopify.saveBar.hide("reeltap-playlist-save").catch(()=>{});blocker.proceed();}}>Discard and leave</s-button></s-banner>}
    <s-stack direction="block" gap="base">
      <s-text-field label="Title" value={title} onInput={e=>setTitle(e.currentTarget.value)}/>
      <details className="rt-disclosure"><summary>Advanced · playlist ID</summary><s-text-field label="Playlist ID" value={actualHandle} disabled={exists} onInput={e=>setHandle(e.currentTarget.value)} placeholder="new-arrivals"/></details>
      <s-select label="Playlist type" value={rule} onChange={e=>{setRule(e.currentTarget.value);setRuleValue("");}}><s-option value="manual">Manual</s-option><s-option value="latest">Latest published videos</s-option><s-option value="label">Collection label</s-option><s-option value="product">Tagged product</s-option><s-option value="collection">Shopify collection</s-option><s-option value="trending">Trending (last 7 days)</s-option><s-option value="creator">Creator</s-option><s-option value="best_selling">Most tagged items sold (30 days)</s-option></s-select>
      {["label","creator"].includes(rule)&&<s-text-field label={rule==="creator"?"Creator name":"Collection label"} value={ruleValue} onInput={e=>setRuleValue(e.currentTarget.value)}/>}
      {rule==="collection"&&<s-stack direction="inline" gap="base"><s-button onClick={async()=>{const selected=await shopify.resourcePicker({type:"collection",multiple:false});if(selected?.[0])setRuleValue(selected[0].id);}}>Choose collection</s-button><s-text>{ruleValue?"Collection selected":"No collection selected"}</s-text></s-stack>}
      {rule==="product"&&<s-stack direction="inline" gap="base"><s-button onClick={async()=>{const selected=await shopify.resourcePicker({type:"product",multiple:false});if(selected?.[0])setRuleValue(selected[0].id);}}>Choose product</s-button><s-text>{ruleValue?"Product selected":"No product selected"}</s-text></s-stack>}
      {rule!=="manual"&&<s-paragraph>Save to build the playlist. Scheduled refresh updates up to 25 matching published videos; availability filtering is configured in the storefront block.</s-paragraph>}
      {rule==="manual"&&<><s-text>Drag to reorder · {ids.length}/25 videos</s-text>
      <s-button onClick={()=>setBrowse(!browse)}>{browse?"Close library search":"Search entire library"}</s-button>{browse&&<MediaPicker kind="library" onSelect={item=>{if(ids.length<25&&!ids.includes(item.id)){setIds([...ids,item.id]);setExtraNames({...extraNames,[item.id]:item.title});}}}/>}
      <s-stack direction="inline" gap="base">
        <s-select label="Add video" value={choice} onChange={e=>setChoice(e.currentTarget.value)}><s-option value="">Select video</s-option>{videos.filter(v=>!ids.includes(v.id)).map(v=><s-option key={v.id} value={v.id}>{names.get(v.id)}</s-option>)}</s-select>
        <s-button disabled={!choice||ids.length>=25} onClick={()=>{setIds([...ids,choice]);setChoice("");}}>Add</s-button>
      </s-stack>
      {ids.map((id,i)=><div key={id} className="rt-reorder-row" draggable onDragStart={e=>{setDragId(id);e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",id);}} onDragEnd={()=>setDragId(null)} onDragOver={e=>{if(dragId)e.preventDefault();}} onDrop={e=>{e.preventDefault();if(dragId)setIds(old=>shiftItem(old,old.indexOf(dragId),i));setDragId(null);}}><s-stack direction="inline" gap="base"><span className="rt-reorder-title"><span aria-hidden="true">⋮⋮</span><span>{i+1}. {names.get(id)||"Video "+id.split("/").pop()}</span></span><s-button disabled={i===0} onClick={()=>move(i,-1)}>Move up</s-button><s-button disabled={i===ids.length-1} onClick={()=>move(i,1)}>Move down</s-button><s-button onClick={()=>setIds(ids.filter(item=>item!==id))}>Remove</s-button></s-stack></div>)}
      </>}
      <s-stack direction="inline" gap="base"><s-button variant="primary" disabled={busy||!title.trim()||!actualHandle.trim()} onClick={submit}>Save playlist</s-button><s-button disabled={busy} onClick={close}>Close editor</s-button>{playlist&&<s-button disabled={busy} onClick={()=>setConfirm(true)}>Delete playlist</s-button>}</s-stack>
      {discardConfirm&&<s-banner tone="warning">Discard unsaved playlist changes? <s-button disabled={busy} onClick={onCancel}>Discard</s-button><s-button onClick={()=>setDiscardConfirm(false)}>Keep editing</s-button></s-banner>}{confirm&&playlist&&<s-banner tone="warning">Delete this playlist? Its videos will remain in the library. <s-button disabled={busy} onClick={()=>f.submit({intent:"delete",handle},{method:"POST"})}>Confirm deletion</s-button></s-banner>}
      {f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}
    </s-stack>
  </s-section>;
}
export default function Playlists(){
  const {playlists,videos,covers,more,morePlaylists,suffix}=useLoaderData<typeof loader>(),[editing,setEditing]=useState<string|null>(null);
  const current=playlists.find(p=>p.handle===editing);
  return <s-page heading="Playlists"><WorkspaceNav area="videos"/>{!editing&&<s-button slot="primary-action" variant="primary" onClick={()=>setEditing("new")}>Create playlist</s-button>}
    {!editing&&<s-section>
      
      {more&&<s-banner tone="info">Library picker previews the first 250 videos; use search for more.</s-banner>}
      {morePlaylists&&<s-banner tone="info">The first 50 playlists are shown.</s-banner>}
      {playlists.length?<div className="rt-playlist-grid">{playlists.map(p=><button type="button" className="rt-template-tile" key={p.id} onClick={()=>setEditing(p.handle)}><div className="rt-playlist-covers">{[0,1,2].map(i=><div key={i}>{covers[p.videos[i]]?<img src={covers[p.videos[i]]} alt="" loading="lazy"/>:<span aria-hidden="true">▶</span>}</div>)}</div><strong>{p.title}</strong><span>{p.videos.length} videos · {p.rule==="manual"?"Curated":"Smart"}</span></button>)}</div>:<div className="rt-empty"><h3>No playlists yet</h3><p>Group your videos into curated or automatic collections.</p><s-button variant="primary" onClick={()=>setEditing("new")}>Create playlist</s-button></div>}
    </s-section>}
    {(editing==="new"||current)&&<Editor key={editing} playlist={current||null} videos={videos} suffix={suffix} onCancel={()=>setEditing(null)}/>}
  </s-page>;
}
