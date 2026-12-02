import { useState } from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, redirect } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { getVideo, videoView, updateVideo, deleteVideo, listImages } from "../reeltap/shopify-content.server";
export async function loader({request,params}:LoaderFunctionArgs){
  const {admin}=await authenticate.admin(request);
  const video=await getVideo(admin,params.handle||"");
  if(!video)throw new Response("Video not found",{status:404});
  return {video,images:await listImages(admin)};
}
export async function action({request,params}:ActionFunctionArgs){
  const {admin}=await authenticate.admin(request);
  const f=await request.formData(), value=(k:string)=>String(f.get(k)||"");
  try{
    if(value("intent")==="delete"){await deleteVideo(admin,params.handle||"");return redirect("/app/videos");}
    if(value("intent")!=="save")throw new Error("Unknown action.");
    const products:unknown=JSON.parse(value("products"));
    if(!Array.isArray(products)||products.some(p=>typeof p!=="string"))throw new Error("Invalid products.");
    await updateVideo(admin,params.handle||"",value("title"),value("playlist"),products,value("published")==="true",value("thumbnail"),value("transcript"));
    return {message:"Video saved.",error:false};
  }catch(error){return {message:error instanceof Error?error.message:"Request failed.",error:true};}
}
type Video=ReturnType<typeof videoView>;
function VideoEditor({video,images}:{video:Video;images:Awaited<ReturnType<typeof listImages>>}){
  const fetcher=useFetcher<typeof action>(), shopify=useAppBridge();
  const [title,setTitle]=useState(video.title),[playlist,setPlaylist]=useState(video.playlist);
  const [products,setProducts]=useState(video.products),[published,setPublished]=useState(video.published);
  const [pickerError,setPickerError]=useState("");
  const [thumbnail,setThumbnail]=useState(video.thumbnail),[transcript,setTranscript]=useState(video.transcript);
  const image=images.find(item=>item.id===thumbnail);
  const [confirmRemove,setConfirmRemove]=useState(false);
  const busy=fetcher.state!=="idle";
  async function pick(){
    try{
      const selected=await shopify.resourcePicker({type:"product",multiple:10,selectionIds:products.map(id=>({id}))});
      if(selected){setProducts(selected.map(p=>p.id));setPickerError("");}
    }catch{setPickerError("Unable to open the product picker. Try again.");}
  }
  return <s-section heading="Video details">
    <s-stack direction="block" gap="base">
      <s-stack direction="inline" gap="base"><s-badge>{video.platform}</s-badge><s-badge>{video.published?"Published":"Draft"}</s-badge>{video.permalink&&<s-link href={video.permalink} target="_blank">View original</s-link>}</s-stack>
      <s-text-field label="Video title" value={title} onInput={e=>setTitle(e.currentTarget.value)}/>
      <s-text-field label="Collection label (optional)" value={playlist} placeholder="e.g. New arrivals" onInput={e=>setPlaylist(e.currentTarget.value)}/>
      <s-select label="Cover image (optional)" value={thumbnail} onChange={e=>setThumbnail(e.currentTarget.value)}>
        <s-option value="">Default cover</s-option>
        {thumbnail&&!image&&<s-option value={thumbnail}>Previously selected cover</s-option>}
        {images.map(item=><s-option key={item.id} value={item.id}>{item.alt||"Image "+item.id.split("/").pop()}</s-option>)}
      </s-select>
      {image?.image?.url&&<s-box maxInlineSize="120px"><s-image src={image.image.url} alt="Selected cover image"/></s-box>}
      <s-text-area label="Video transcript (optional)" value={transcript} onInput={e=>setTranscript(e.currentTarget.value)} />
      <s-stack direction="inline" gap="base"><s-button onClick={pick} disabled={busy}>Choose products</s-button><s-text>{products.length} tagged</s-text>{products.length>0&&<s-button onClick={()=>setProducts([])} disabled={busy}>Clear</s-button>}</s-stack>
      {pickerError&&<s-banner tone="critical">{pickerError}</s-banner>}
      <s-checkbox label="Published on storefront" checked={published} onChange={e=>setPublished(e.currentTarget.checked)}/>
      <s-stack direction="inline" gap="base">
        <s-button variant="primary" disabled={busy} onClick={()=>fetcher.submit({intent:"save",handle:video.handle,title,playlist,products:JSON.stringify(products),published:String(published),thumbnail,transcript},{method:"POST"})}>Save video</s-button>
        <s-button disabled={busy} onClick={()=>setConfirmRemove(!confirmRemove)}>Remove</s-button>
      </s-stack>
      {confirmRemove&&<s-banner tone="warning">Remove this library entry? The original media is retained. <s-button disabled={busy} onClick={()=>fetcher.submit({intent:"delete",handle:video.handle},{method:"POST"})}>Confirm removal</s-button></s-banner>}
      {fetcher.data&&<s-banner tone={fetcher.data.error?"critical":"success"}>{fetcher.data.message}</s-banner>}
    </s-stack>
  </s-section>;
}

export default function VideoDetails(){
  const {video,images}=useLoaderData<typeof loader>();
  return <s-page heading={video.title}><s-link slot="breadcrumb-actions" href="/app/videos">Video library</s-link><VideoEditor key={video.id} video={video} images={images}/></s-page>;
}
