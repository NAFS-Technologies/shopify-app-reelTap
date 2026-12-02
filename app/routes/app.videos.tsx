import { useState } from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { listVideos, videoView, listFiles, importSocial, importFile, updateVideo, deleteVideo } from "../reeltap/shopify-content.server";
import { uniqueLinks } from "../reeltap/social.mjs";

export async function loader({request}:LoaderFunctionArgs){
  const {admin}=await authenticate.admin(request);
  const after=new URL(request.url).searchParams.get("after");
  const [page,files]=await Promise.all([listVideos(admin,after),listFiles(admin)]);
  return {videos:page.nodes.map(videoView),files,pageInfo:page.pageInfo,after};
}
export async function action({request}:ActionFunctionArgs){
  const {admin}=await authenticate.admin(request);
  const f=await request.formData(), value=(k:string)=>String(f.get(k)||"");
  try{
    switch(value("intent")){
      case "social":{
        let added=0,skipped=0;const errors:string[]=[];
        for(const link of uniqueLinks(value("links"))){
          try{if(await importSocial(admin,link))added++;else skipped++;}
          catch(error){errors.push(error instanceof Error?error.message:"Import failed.");}
        }
        return {message:added+" imported, "+skipped+" already in library"+(errors.length?", "+errors.length+" failed. "+errors.join(" | "):"."),error:errors.length>0};
      }
      case "file": return {message:await importFile(admin,value("file"),value("title"))?"Video imported as draft.":"Video already exists.",error:false};
      case "save":{
        const products:unknown=JSON.parse(value("products"));
        if(!Array.isArray(products)||products.some(p=>typeof p!=="string"))throw new Error("Invalid products.");
        await updateVideo(admin,value("handle"),value("title"),value("playlist"),products,value("published")==="true");
        return {message:"Video saved.",error:false};
      }
      case "delete":await deleteVideo(admin,value("handle"));return {message:"Video removed. Original Shopify file or social post was not deleted.",error:false};
      default:throw new Error("Unknown action.");
    }
  }catch(error){return {message:error instanceof Error?error.message:"Request failed.",error:true};}
}
const fieldStyle={width:"100%",padding:"10px",border:"1px solid #8a8a8a",borderRadius:"8px",font:"inherit",background:"white",color:"#303030"};
type Video=ReturnType<typeof videoView>;
function VideoEditor({video}:{video:Video}){
  const fetcher=useFetcher<typeof action>(), shopify=useAppBridge();
  const [title,setTitle]=useState(video.title),[playlist,setPlaylist]=useState(video.playlist);
  const [products,setProducts]=useState(video.products),[published,setPublished]=useState(video.published);
  const [pickerError,setPickerError]=useState("");
  const [confirmRemove,setConfirmRemove]=useState(false);
  const busy=fetcher.state!=="idle";
  async function pick(){
    try{
      const selected=await shopify.resourcePicker({type:"product",multiple:10,selectionIds:products.map(id=>({id}))});
      if(selected){setProducts(selected.map(p=>p.id));setPickerError("");}
    }catch{setPickerError("Unable to open the product picker. Try again.");}
  }
  return <s-section heading={video.title}>
    <s-stack direction="block" gap="base">
      <s-stack direction="inline" gap="base"><s-badge>{video.platform}</s-badge><s-badge>{video.published?"Published":"Draft"}</s-badge>{video.permalink&&<s-link href={video.permalink} target="_blank">View original</s-link>}</s-stack>
      <label>Video title<input style={fieldStyle} value={title} maxLength={120} onChange={e=>setTitle(e.target.value)}/></label>
      <label>Playlist name<input style={fieldStyle} value={playlist} maxLength={80} placeholder="e.g. New arrivals" onChange={e=>setPlaylist(e.target.value)}/></label>
      <s-stack direction="inline" gap="base"><s-button onClick={pick} disabled={busy}>Choose products</s-button><s-text>{products.length} tagged</s-text>{products.length>0&&<s-button onClick={()=>setProducts([])} disabled={busy}>Clear</s-button>}</s-stack>
      {pickerError&&<s-banner tone="critical">{pickerError}</s-banner>}
      <label><input type="checkbox" checked={published} onChange={e=>setPublished(e.target.checked)}/> Published on storefront</label>
      <s-stack direction="inline" gap="base">
        <s-button variant="primary" disabled={busy} onClick={()=>fetcher.submit({intent:"save",handle:video.handle,title,playlist,products:JSON.stringify(products),published:String(published)},{method:"POST"})}>Save video</s-button>
        <s-button disabled={busy} onClick={()=>setConfirmRemove(!confirmRemove)}>Remove</s-button>
      </s-stack>
      {confirmRemove&&<s-banner tone="warning">Remove this library entry? The original media is retained. <s-button disabled={busy} onClick={()=>fetcher.submit({intent:"delete",handle:video.handle},{method:"POST"})}>Confirm removal</s-button></s-banner>}
      {fetcher.data&&<s-banner tone={fetcher.data.error?"critical":"success"}>{fetcher.data.message}</s-banner>}
    </s-stack>
  </s-section>;
}
export default function Videos(){
  const {videos,files,pageInfo,after}=useLoaderData<typeof loader>();
  const social=useFetcher<typeof action>(), native=useFetcher<typeof action>();
  const [links,setLinks]=useState(""),[file,setFile]=useState(""),[title,setTitle]=useState(""),[filter,setFilter]=useState("");
  const shown=videos.filter(v=>(v.title+" "+v.platform+" "+v.playlist).toLowerCase().includes(filter.toLowerCase()));
  return <s-page heading="Video library">
    <s-section heading="Import public videos">
      <s-paragraph>Paste up to 25 full Instagram Reel or TikTok video links. New videos are drafts. Confirm you have permission to display them.</s-paragraph>
      <s-stack direction="block" gap="base">
        <label>Video links<textarea rows={4} style={fieldStyle} value={links} onChange={e=>setLinks(e.target.value)} placeholder="https://www.instagram.com/reel/…/"/></label>
        <s-button variant="primary" disabled={!links.trim()||social.state!=="idle"} onClick={()=>social.submit({intent:"social",links},{method:"POST"})}>Import links</s-button>
        {social.data&&<s-banner tone={social.data.error?"critical":"success"}>{social.data.message}</s-banner>}
      </s-stack>
    </s-section>
    <s-section heading="Shopify Files">
      <s-paragraph>Upload your original videos in Shopify Content → Files, then select one of the latest ready videos below. ReelTap never copies the video.</s-paragraph>
      <s-stack direction="block" gap="base">
        <label>Video<select style={fieldStyle} value={file} onChange={e=>setFile(e.target.value)}><option value="">Select a video</option>{files.map(f=><option key={f.id} value={f.id}>{f.alt||"Video "+f.id.split("/").pop()}</option>)}</select></label>
        <label>Title<input style={fieldStyle} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label>
        <s-button disabled={!file||native.state!=="idle"} onClick={()=>native.submit({intent:"file",file,title},{method:"POST"})}>Import Shopify video</s-button>
        {native.data&&<s-banner tone={native.data.error?"critical":"success"}>{native.data.message}</s-banner>}
      </s-stack>
    </s-section>
    <s-section heading="Your videos">
      <label>Filter this page<input style={fieldStyle} value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Title, source or playlist"/></label>
      {!shown.length&&<s-paragraph>No matching videos. Import one to get started.</s-paragraph>}
      <s-stack direction="inline" gap="base">
        {after&&<s-link href="/app/videos">First page</s-link>}
        {pageInfo.hasNextPage&&pageInfo.endCursor&&<s-link href={"/app/videos?after="+encodeURIComponent(pageInfo.endCursor)}>Next page</s-link>}
      </s-stack>
    </s-section>
    {shown.map(video=><VideoEditor key={video.id} video={video}/>)}
  </s-page>;
}
