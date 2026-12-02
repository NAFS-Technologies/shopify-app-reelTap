import {requireActivePlan} from "../reeltap/pricing.server";
import FrameStudio from "../reeltap/FrameStudio";
import AiAssist from "../reeltap/AiAssist";
import {aiAvailability} from "../reeltap/ai.server";
import Timeline from "../reeltap/Timeline";
import MediaPicker from "../reeltap/MediaPicker";
import {videoPreview} from "../reeltap/library.server";
import { createElement,useState,useEffect } from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, redirect } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { getVideo, videoView, updateVideo, deleteVideo, listImages,productNames } from "../reeltap/shopify-content.server";
export async function loader({request,params}:LoaderFunctionArgs){
  const {admin}=await authenticate.admin(request);
  const video=await getVideo(admin,params.handle||"");
  if(!video)throw new Response("Video not found",{status:404});
  return {video,images:await listImages(admin),names:await productNames(admin,video.products),preview:await videoPreview(admin,video),ai:aiAvailability()};
}
export async function action({request,params}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  const f=await request.formData(), value=(k:string)=>String(f.get(k)||"");
  try{
    if(value("intent")==="delete"){await deleteVideo(admin,params.handle||"");return redirect("/app/videos");}
    if(value("intent")!=="save")throw new Error("Unknown action.");
    if(value("published")==="true")await requireActivePlan(admin,session.shop);
    const products:unknown=JSON.parse(value("products"));
    if(!Array.isArray(products)||products.some(p=>typeof p!=="string"))throw new Error("Invalid products.");
    await updateVideo(admin,params.handle||"",value("title"),value("playlist"),products,value("published")==="true",value("thumbnail"),value("transcript"),JSON.parse(value("timing")||"[]"),value("captions"));
    return {message:"Video saved.",error:false};
  }catch(error){return {message:error instanceof Error?error.message:"Request failed.",error:true};}
}
type Video=ReturnType<typeof videoView>;
function VideoEditor({video,images,names,preview,ai}:{video:Video;images:Awaited<ReturnType<typeof listImages>>;names:Record<string,string>;preview:Awaited<ReturnType<typeof videoPreview>>;ai:ReturnType<typeof aiAvailability>}){
  const fetcher=useFetcher<typeof action>(),shopify=useAppBridge(),suggest=useFetcher<{suggestions:{id:string;title:string;vendor:string;score:number;reason:string;cover:string}[];error:string}>();
  const [title,setTitle]=useState(video.title),[playlist,setPlaylist]=useState(video.playlist);
  const [products,setProducts]=useState(video.products),[published,setPublished]=useState(video.published);
  const [pickerError,setPickerError]=useState("");
  const [thumbnail,setThumbnail]=useState(video.thumbnail),[transcript,setTranscript]=useState(video.transcript);
  const [timing,setTiming]=useState(video.timing),[captions,setCaptions]=useState(video.captions),[productLabels,setProductLabels]=useState(names);
  const image=images.find(item=>item.id===thumbnail);
  const [confirmRemove,setConfirmRemove]=useState(false),[browse,setBrowse]=useState(false);
  const [saved,setSaved]=useState(()=>JSON.stringify([video.title,video.playlist,video.products,video.published,video.thumbnail,video.transcript,video.timing,video.captions]));
  const [pending,setPending]=useState<{snapshot:string;previous:typeof fetcher.data}>();
  const current=JSON.stringify([title,playlist,products,published,thumbnail,transcript,timing,captions]);
  const busy=fetcher.state!=="idle";
  if(!busy&&fetcher.data&&pending&&fetcher.data!==pending.previous){
    if(!fetcher.data.error)setSaved(pending.snapshot);
    setPending(undefined);
  }
  const dirty=current!==saved;
  useEffect(()=>{
    if(!dirty)return;
    const listener=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    window.addEventListener("beforeunload",listener);
    return()=>window.removeEventListener("beforeunload",listener);
  },[dirty]);
  const save=()=>{setPending({snapshot:current,previous:fetcher.data});fetcher.submit({intent:"save",handle:video.handle,title,playlist,products:JSON.stringify(products),published:String(published),thumbnail,transcript,timing:JSON.stringify(timing),captions},{method:"POST"});};
  const discard=()=>{const [t,l,p,b,h,tr,ti,cc]=JSON.parse(saved) as [string,string,string[],boolean,string,string,Video["timing"],string];setTitle(t);setPlaylist(l);setProducts(p);setPublished(b);setThumbnail(h);setTranscript(tr);setTiming(ti);setCaptions(cc);};
  useEffect(()=>{void (dirty?shopify.saveBar.show("reeltap-editor"):shopify.saveBar.hide("reeltap-editor")).catch(()=>{});},[dirty,shopify]);
  useEffect(()=>()=>{void shopify.saveBar.hide("reeltap-editor").catch(()=>{});},[shopify]);
  async function pick(){
    try{
      const selected=await shopify.resourcePicker({type:"product",multiple:10,selectionIds:products.map(id=>({id}))});
      if(selected){setProducts(selected.map(p=>p.id));setProductLabels(Object.fromEntries(selected.map(p=>[p.id,p.title])));setTiming(old=>old.filter(t=>selected.some(p=>p.id===t.product)));setPickerError("");}
    }catch{setPickerError("Unable to open the product picker. Try again.");}
  }
  return <><s-section heading="Video details">
    {createElement("ui-save-bar",{id:"reeltap-editor"},createElement("button",{variant:"primary",disabled:busy,onClick:save} as {variant:string;disabled:boolean;onClick:()=>void},"Save"),createElement("button",{disabled:busy,onClick:discard},"Discard"))}
    <div className="rt-editor-columns"><div>
    <s-stack direction="block" gap="base">
      <s-stack direction="inline" gap="base"><s-badge>{video.platform}</s-badge><s-badge>{video.published?"Published":"Draft"}</s-badge>{video.permalink&&<s-link href={video.permalink} target="_blank">View original</s-link>}</s-stack>
      <s-text-field label="Video title" value={title} onInput={e=>setTitle(e.currentTarget.value)}/>
      <s-text-field label="Collection label (optional)" value={playlist} placeholder="e.g. New arrivals" onInput={e=>setPlaylist(e.currentTarget.value)}/>
      <s-button onClick={()=>setBrowse(!browse)}>{browse?"Close image browser":"Browse all cover images"}</s-button>
      {browse&&<MediaPicker kind="image" onSelect={item=>{setThumbnail(item.id);setBrowse(false);}}/>}
      <s-select label="Cover image (optional)" value={thumbnail} onChange={e=>setThumbnail(e.currentTarget.value)}>
        <s-option value="">Default cover</s-option>
        {thumbnail&&!image&&<s-option value={thumbnail}>Previously selected cover</s-option>}
        {images.map(item=><s-option key={item.id} value={item.id}>{item.alt||"Image "+item.id.split("/").pop()}</s-option>)}
      </s-select>
      {image?.image?.url&&<s-box maxInlineSize="120px"><s-image src={image.image.url} alt="Selected cover image"/></s-box>}
      <s-text-area label="Video transcript (optional)" value={transcript} onInput={e=>setTranscript(e.currentTarget.value)} />
      <s-section heading="Suggested products"><s-button disabled={suggest.state!=="idle"} onClick={()=>suggest.submit({text:[title,video.sourceCaption,transcript].join(" ")},{method:"POST",action:"/app/suggestions"})}>Find matching products</s-button>
        {suggest.data?.error&&<s-banner tone="warning">{suggest.data.error}</s-banner>}
        {suggest.data&& !suggest.data.error&&!suggest.data.suggestions.length&&<s-paragraph>No confident text matches. Choose products manually.</s-paragraph>}
        {suggest.data?.suggestions.map(p=><s-box key={p.id} padding="small" borderWidth="base"><s-stack direction="inline" gap="base">{p.cover&&<img src={p.cover} alt="" width={44} height={44} style={{objectFit:"cover"}}/>}<s-text>{p.title} · {p.reason}</s-text><s-button disabled={products.includes(p.id)||products.length>=10} onClick={()=>{setProducts([...products,p.id]);setProductLabels({...productLabels,[p.id]:p.title});}}> {products.includes(p.id)?"Tagged":"Add product"}</s-button></s-stack></s-box>)}
      </s-section>
      <s-stack direction="inline" gap="base"><s-button onClick={pick} disabled={busy}>Choose products</s-button><s-text>{products.length} tagged</s-text>{products.length>0&&<s-button onClick={()=>{setProducts([]);setTiming([]);}} disabled={busy}>Clear</s-button>}</s-stack>
      </s-stack></div><div><s-stack gap="base">
      {video.platform==="shopify"&&<FrameStudio handle={video.handle} vision={ai.vision} products={products} onCover={setThumbnail} onProduct={p=>{setProducts([...products,p.id]);setProductLabels({...productLabels,[p.id]:p.title});}}/>}
      {video.platform==="shopify"&&<AiAssist handle={video.handle} available={ai} products={products} onAdd={p=>{setProducts([...products,p.id]);setProductLabels({...productLabels,[p.id]:p.title});}} onTranscript={setTranscript} onCaptions={setCaptions}/>}
      {video.platform==="shopify"&&<s-section heading="Timed products and captions">
        <Timeline src={preview.url} cover={preview.cover} cues={timing} products={products} labels={productLabels} onChange={setTiming} captions={captions}/>
        <s-paragraph>Fine-tune selected product coordinates or timing below.</s-paragraph>
        {timing.map((cue,i)=><s-box key={i} padding="base" borderWidth="base" borderRadius="base"><s-stack direction="block" gap="base">
          <s-select label="Product" value={cue.product} onChange={e=>setTiming(old=>old.map((t,j)=>j===i?{...t,product:e.currentTarget.value}:t))}>{products.map(id=><s-option key={id} value={id}>{productLabels[id]||id}</s-option>)}</s-select>
          <div className="rt-numeric-fields">{(["start","end","x","y"] as const).map(key=><label key={key}>{key==="start"?"Start (s)":key==="end"?"End (s)":key==="x"?"Horizontal %":"Vertical %"} <input type="number" step="0.1" value={cue[key]} onChange={e=>setTiming(old=>old.map((t,j)=>j===i?{...t,[key]:Number(e.target.value)}:t))}/></label>)}</div>
          <s-button onClick={()=>setTiming(old=>old.filter((_,j)=>j!==i))}>Remove cue</s-button>
        </s-stack></s-box>)}
        <s-button disabled={!products.length||timing.length>=30} onClick={()=>setTiming(old=>[...old,{product:products[0],start:0,end:5,x:50,y:40}])}>Add timed product</s-button>
        <s-text-area label="WebVTT captions (optional)" value={captions} onInput={e=>setCaptions(e.currentTarget.value)} placeholder={"WEBVTT\n\n00:00:00.000 --> 00:00:04.000\nCaption text"}/>
      </s-section>}
      {products.length>0&&<s-stack gap="small">{products.map(id=><s-stack key={id} direction="inline" gap="base"><s-text>{productLabels[id]||id}</s-text><s-button onClick={()=>{setProducts(products.filter(p=>p!==id));setTiming(timing.filter(t=>t.product!==id));}}>Remove</s-button></s-stack>)}</s-stack>}
      {pickerError&&<s-banner tone="critical">{pickerError}</s-banner>}
      <s-checkbox label="Published on storefront" checked={published} onChange={e=>setPublished(e.currentTarget.checked)}/>
      <div className="rt-edit-actions"><s-stack direction="inline" gap="base">
        <s-button variant="primary" disabled={busy||!dirty} onClick={save}>Save video</s-button><s-button disabled={busy||!dirty} onClick={discard}>Discard changes</s-button>
        <s-button disabled={busy} onClick={()=>setConfirmRemove(!confirmRemove)}>Remove</s-button>
      </s-stack></div>
      {confirmRemove&&<s-banner tone="warning">Remove this library entry? The original media is retained. <s-button disabled={busy} onClick={async()=>{await shopify.saveBar.hide("reeltap-editor").catch(()=>{});fetcher.submit({intent:"delete",handle:video.handle},{method:"POST"});}}>Confirm removal</s-button></s-banner>}
      {fetcher.data&&<s-banner tone={fetcher.data.error?"critical":"success"}>{fetcher.data.message}</s-banner>}
    </s-stack></div></div>
  </s-section></>;
}

export default function VideoDetails(){
  const {video,images,names,preview,ai}=useLoaderData<typeof loader>();
  return <s-page heading={video.title}><s-link slot="breadcrumb-actions" href="/app/videos">Video library</s-link><VideoEditor key={video.id} video={video} images={images} names={names} preview={preview} ai={ai}/></s-page>;
}
