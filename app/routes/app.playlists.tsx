import MediaPicker from "../reeltap/MediaPicker";
import {requireActivePlan} from "../reeltap/pricing.server";
import { useAppBridge } from "@shopify/app-bridge-react";
import { useState } from "react";
import type { ActionFunctionArgs,LoaderFunctionArgs } from "react-router";
import { useFetcher,useLoaderData } from "react-router";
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
  return {playlists:playlists.nodes.map(playlistView),videos,more,morePlaylists:playlists.pageInfo.hasNextPage};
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
function Editor({playlist,videos,onCancel}:{playlist:Playlist|null;videos:Video[];onCancel:()=>void}){
  const f=useFetcher<typeof action>(),[title,setTitle]=useState(playlist?.title||""),[handle,setHandle]=useState(playlist?.handle||""),[ids,setIds]=useState(playlist?.videos||[]),[choice,setChoice]=useState(""),[confirm,setConfirm]=useState(false);
  const busy=f.state!=="idle",shopify=useAppBridge();
  const [browse,setBrowse]=useState(false),[extraNames,setExtraNames]=useState<Record<string,string>>({});
  const [rule,setRule]=useState(playlist?.rule||"manual"),[ruleValue,setRuleValue]=useState(playlist?.ruleValue||"");
  const names=new Map([...videos.map(v=>[v.id,v.title+(v.published?"":" (draft)")] as const),...Object.entries(extraNames)]);
  const move=(i:number,by:number)=>{const next=[...ids];[next[i],next[i+by]]=[next[i+by],next[i]];setIds(next);};
  return <s-section heading={playlist?"Edit playlist":"Create playlist"}>
    <s-stack direction="block" gap="base">
      <s-text-field label="Title" value={title} onInput={e=>setTitle(e.currentTarget.value)}/>
      <s-text-field label="Storefront handle" value={handle} disabled={Boolean(playlist)} onInput={e=>setHandle(e.currentTarget.value)} placeholder="new-arrivals"/>
      <s-select label="Playlist type" value={rule} onChange={e=>{setRule(e.currentTarget.value);setRuleValue("");}}><s-option value="manual">Manual</s-option><s-option value="latest">Latest published videos</s-option><s-option value="label">Collection label</s-option><s-option value="product">Tagged product</s-option><s-option value="collection">Shopify collection</s-option><s-option value="trending">Trending (last 7 days)</s-option><s-option value="creator">Creator</s-option><s-option value="best_selling">Most tagged items sold (30 days)</s-option></s-select>
      {["label","creator"].includes(rule)&&<s-text-field label={rule==="creator"?"Creator name":"Collection label"} value={ruleValue} onInput={e=>setRuleValue(e.currentTarget.value)}/>}
      {rule==="collection"&&<s-stack direction="inline" gap="base"><s-button onClick={async()=>{const selected=await shopify.resourcePicker({type:"collection",multiple:false});if(selected?.[0])setRuleValue(selected[0].id);}}>Choose collection</s-button><s-text>{ruleValue?"Collection selected":"No collection selected"}</s-text></s-stack>}
      {rule==="product"&&<s-stack direction="inline" gap="base"><s-button onClick={async()=>{const selected=await shopify.resourcePicker({type:"product",multiple:false});if(selected?.[0])setRuleValue(selected[0].id);}}>Choose product</s-button><s-text>{ruleValue?"Product selected":"No product selected"}</s-text></s-stack>}
      {rule!=="manual"&&<s-paragraph>Save to build the playlist. Scheduled refresh updates up to 25 matching published videos; availability filtering is configured in the storefront block.</s-paragraph>}
      {rule==="manual"&&<><s-paragraph>Choose up to 25 videos and arrange the order. Drafts will not appear on the storefront.</s-paragraph>
      <s-button onClick={()=>setBrowse(!browse)}>{browse?"Close library search":"Search entire library"}</s-button>{browse&&<MediaPicker kind="library" onSelect={item=>{if(ids.length<25&&!ids.includes(item.id)){setIds([...ids,item.id]);setExtraNames({...extraNames,[item.id]:item.title});}}}/>}
      <s-stack direction="inline" gap="base">
        <s-select label="Add video" value={choice} onChange={e=>setChoice(e.currentTarget.value)}><s-option value="">Select video</s-option>{videos.filter(v=>!ids.includes(v.id)).map(v=><s-option key={v.id} value={v.id}>{names.get(v.id)}</s-option>)}</s-select>
        <s-button disabled={!choice||ids.length>=25} onClick={()=>{setIds([...ids,choice]);setChoice("");}}>Add</s-button>
      </s-stack>
      {ids.map((id,i)=><s-box key={id} padding="base" borderWidth="base" borderRadius="base"><s-stack direction="inline" gap="base"><s-text>{i+1}. {names.get(id)||"Video "+id.split("/").pop()}</s-text><s-button disabled={i===0} onClick={()=>move(i,-1)}>Move up</s-button><s-button disabled={i===ids.length-1} onClick={()=>move(i,1)}>Move down</s-button><s-button onClick={()=>setIds(ids.filter(item=>item!==id))}>Remove</s-button></s-stack></s-box>)}
      </>}
      <s-stack direction="inline" gap="base"><s-button variant="primary" disabled={busy||!title.trim()||!handle.trim()} onClick={()=>f.submit({intent:"save",title,handle,videos:JSON.stringify(ids),new:String(!playlist),rule,ruleValue},{method:"POST"})}>Save playlist</s-button><s-button onClick={onCancel}>Close editor</s-button>{playlist&&<s-button onClick={()=>setConfirm(true)}>Delete playlist</s-button>}</s-stack>
      {confirm&&playlist&&<s-banner tone="warning">Delete this playlist? Its videos will remain in the library. <s-button disabled={busy} onClick={()=>f.submit({intent:"delete",handle:playlist.handle},{method:"POST"})}>Confirm deletion</s-button></s-banner>}
      {f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}
    </s-stack>
  </s-section>;
}
export default function Playlists(){
  const {playlists,videos,more,morePlaylists}=useLoaderData<typeof loader>(),[editing,setEditing]=useState<string|null>(null);
  const current=playlists.find(p=>p.handle===editing);
  return <s-page heading="Playlists"><s-button slot="primary-action" variant="primary" onClick={()=>setEditing("new")}>Create playlist</s-button>
    <s-section>
      <s-paragraph>Use a playlist handle in a ReelTap theme block to display a curated, ordered set of videos.</s-paragraph>
      {more&&<s-banner tone="info">The picker currently shows the first 250 library videos.</s-banner>}
      {morePlaylists&&<s-banner tone="info">The first 50 playlists are shown.</s-banner>}
      {playlists.length?<s-table><s-table-header-row><s-table-header>Name</s-table-header><s-table-header>Handle</s-table-header><s-table-header>Type</s-table-header><s-table-header>Videos</s-table-header></s-table-header-row><s-table-body>{playlists.map(p=><s-table-row key={p.id}><s-table-cell><s-button variant="tertiary" onClick={()=>setEditing(p.handle)}>{p.title}</s-button></s-table-cell><s-table-cell>{p.handle}</s-table-cell><s-table-cell>{p.rule}</s-table-cell><s-table-cell>{p.videos.length}</s-table-cell></s-table-row>)}</s-table-body></s-table>:<s-paragraph>No playlists yet.</s-paragraph>}
    </s-section>
    {(editing==="new"||current)&&<Editor key={editing} playlist={current||null} videos={videos} onCancel={()=>setEditing(null)}/>}
  </s-page>;
}
