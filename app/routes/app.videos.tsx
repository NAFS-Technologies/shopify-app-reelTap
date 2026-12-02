import {useState} from "react";
import type {LoaderFunctionArgs,ActionFunctionArgs} from "react-router";
import {Form,useFetcher,useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {browseVideos} from "../reeltap/library.server";
import {getVideo,patchVideo,setVideoState} from "../reeltap/shopify-content.server";
import {safeVideoHandles} from "../reeltap/library.mjs";
import {requireActivePlan} from "../reeltap/pricing.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin}=await authenticate.admin(request);
  return browseVideos(admin,new URL(request.url).searchParams);
}
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request),form=await request.formData(),intent=String(form.get("intent")||"");
  try{
    const handles=safeVideoHandles(JSON.parse(String(form.get("handles")||"[]")));
    if(!["publish","unpublish","label"].includes(intent))throw new Error("Unknown action.");
    if(intent!=="unpublish")await requireActivePlan(admin,session.shop);
    const label=String(form.get("label")||"").trim();
    if(label.length>80||/[\r\n]/.test(label))throw new Error("Use a label up to 80 characters.");
    let saved=0;const failures:string[]=[];
    for(const handle of handles){
      try{if(intent==="label"){const v=await getVideo(admin,handle);if(!v)throw new Error("Video no longer exists.");await patchVideo(admin,v.id,{playlist:label});}else await setVideoState(admin,handle,intent==="publish");saved++;}
      catch(e){failures.push(handle+": "+(e instanceof Error?e.message:"Failed"));}
    }
    return {error:failures.length>0,message:saved+" of "+handles.length+" updated."+ (failures.length?" "+failures.join("; "):"")};
  }catch(e){return {error:true,message:e instanceof Error?e.message:"Bulk update failed."};}
}
export default function Videos(){
  const {videos,q,status,platform,pageInfo,after}=useLoaderData<typeof loader>(),f=useFetcher<typeof action>();
  const [view,setView]=useState("grid"),[selected,setSelected]=useState<string[]>([]),[label,setLabel]=useState(""),[confirm,setConfirm]=useState(false);
  const [search,setSearch]=useState(q),[state,setState]=useState(status),[source,setSource]=useState(platform);
  const visible=selected.filter(h=>videos.some(v=>v.handle===h));
  const toggle=(handle:string)=>setSelected(old=>old.includes(handle)?old.filter(x=>x!==handle):[...old,handle]);
  const url=(cursor?:string)=>"/app/videos?"+new URLSearchParams({q,status,platform,...(cursor?{after:cursor}:{})});
  const submit=(intent:string)=>{f.submit({intent,handles:JSON.stringify(visible),label},{method:"POST"});setConfirm(false);};
  return <s-page heading="Video library">
    <s-button slot="primary-action" variant="primary" href="/app/import">Add videos</s-button>
    <s-section><Form method="get" onSubmit={()=>setSelected([])}><s-stack gap="base">
      <s-text-field label="Search video titles across your library" value={search} onInput={e=>setSearch(e.currentTarget.value)}/><input type="hidden" name="q" value={search}/>
      <s-stack direction="inline" gap="base"><s-select label="Status" value={state} onChange={e=>setState(e.currentTarget.value)}><s-option value="all">All</s-option><s-option value="published">Published</s-option><s-option value="draft">Drafts</s-option></s-select><input type="hidden" name="status" value={state}/>
      <s-select label="Source" value={source} onChange={e=>setSource(e.currentTarget.value)}><s-option value="all">All sources</s-option><s-option value="shopify">Shopify</s-option><s-option value="instagram">Instagram</s-option><s-option value="tiktok">TikTok</s-option></s-select><input type="hidden" name="platform" value={source}/>
      <s-button type="submit">Apply filters</s-button><s-link href="/app/videos">Reset</s-link></s-stack>
    </s-stack></Form></s-section>
    <s-section>
      <s-stack gap="base">
        <s-stack direction="inline" gap="base"><s-text>{videos.length} on this page</s-text><s-checkbox label="Select this page" checked={videos.length>0&&visible.length===videos.length} onChange={e=>setSelected(e.currentTarget.checked?videos.map(v=>v.handle):[])}/><s-text>{visible.length} selected</s-text><s-button variant={view==="grid"?"primary":"secondary"} onClick={()=>setView("grid")}>Gallery</s-button><s-button variant={view==="list"?"primary":"secondary"} onClick={()=>setView("list")}>List</s-button></s-stack>
        {visible.length>0&&<s-box padding="base" background="subdued"><s-stack gap="base"><s-stack direction="inline" gap="base"><s-button disabled={f.state!=="idle"} onClick={()=>setConfirm(true)}>Publish selected</s-button><s-button disabled={f.state!=="idle"} onClick={()=>submit("unpublish")}>Unpublish</s-button><s-text-field label="Collection label" value={label} onInput={e=>setLabel(e.currentTarget.value)}/><s-button disabled={f.state!=="idle"} onClick={()=>submit("label")}>Set label</s-button></s-stack>{confirm&&<s-banner tone="warning">Publish {visible.length} selected videos? Verify content rights and product tags first. <s-button onClick={()=>submit("publish")} disabled={f.state!=="idle"}>Confirm publish</s-button><s-button onClick={()=>setConfirm(false)}>Cancel</s-button></s-banner>}</s-stack></s-box>}
        {f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}
        {view==="grid"?<div className="rt-library-grid">{videos.map(v=><s-box key={v.id} padding="small" borderWidth="base" borderRadius="base"><s-stack gap="small"><a href={"/app/videos/"+encodeURIComponent(v.handle)} aria-label={"Edit "+v.title} className="rt-library-cover">{v.cover?<img loading="lazy" alt="" src={v.cover} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<span style={{display:"grid",height:"100%",placeItems:"center",color:"#555"}}>{v.platform} video</span>}</a><s-checkbox label={v.title} checked={visible.includes(v.handle)} onChange={()=>toggle(v.handle)}/><s-stack direction="inline" gap="small"><s-badge tone={v.published?"success":"neutral"}>{v.published?"Published":"Draft"}</s-badge><s-text>{v.products.length} products · {v.platform}</s-text></s-stack><s-link href={"/app/videos/"+encodeURIComponent(v.handle)}>Edit video</s-link></s-stack></s-box>)}</div>:<s-table><s-table-header-row><s-table-header>Select</s-table-header><s-table-header>Video</s-table-header><s-table-header>Source</s-table-header><s-table-header>Status</s-table-header><s-table-header>Products</s-table-header></s-table-header-row><s-table-body>{videos.map(v=><s-table-row key={v.id}><s-table-cell><s-checkbox accessibilityLabel={"Select "+v.title} checked={visible.includes(v.handle)} onChange={()=>toggle(v.handle)}/></s-table-cell><s-table-cell><s-link href={"/app/videos/"+encodeURIComponent(v.handle)}>{v.title}</s-link></s-table-cell><s-table-cell>{v.platform}</s-table-cell><s-table-cell>{v.published?"Published":"Draft"}</s-table-cell><s-table-cell>{v.products.length}</s-table-cell></s-table-row>)}</s-table-body></s-table>}
        {!videos.length&&<s-box padding="large" background="subdued" borderRadius="base"><s-stack gap="base"><s-heading>No videos in this view</s-heading><s-paragraph>Change filters or import your first video.</s-paragraph><s-button href="/app/import">Add videos</s-button></s-stack></s-box>}
        <s-stack direction="inline" gap="base">{after&&<s-button href={url()}>First page</s-button>}{pageInfo.hasNextPage&&pageInfo.endCursor&&<s-button href={url(pageInfo.endCursor)}>Next page</s-button>}</s-stack>
      </s-stack>
    </s-section>
  </s-page>;
}
