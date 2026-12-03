import {requireActivePlan} from "../reeltap/pricing.server";
import {captionDraftError} from "../reeltap/caption-drafts.mjs";
import CaptionEditor from "../reeltap/CaptionEditor";
import FrameStudio from "../reeltap/FrameStudio";
import AiAssist from "../reeltap/AiAssist";
import {aiAvailability} from "../reeltap/ai.server";
import Timeline from "../reeltap/Timeline";
import MediaPicker from "../reeltap/MediaPicker";
import {videoPreview} from "../reeltap/library.server";
import { createElement,useState,useEffect } from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, redirect, useBlocker } from "react-router";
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
  const [confirmRemove,setConfirmRemove]=useState(false),[browse,setBrowse]=useState(false),[panel,setPanel]=useState("products"),[focusMode,setFocusMode]=useState(false),[deleting,setDeleting]=useState(false);
  const [saved,setSaved]=useState(()=>JSON.stringify([video.title,video.playlist,video.products,video.published,video.thumbnail,video.transcript,video.timing,video.captions]));
  const [pending,setPending]=useState<{snapshot:string;previous:typeof fetcher.data}>();
  const current=JSON.stringify([title,playlist,products,published,thumbnail,transcript,timing,captions]);
  const busy=fetcher.state!=="idle";
  if(!busy&&fetcher.data&&pending&&fetcher.data!==pending.previous){
    if(!fetcher.data.error)setSaved(pending.snapshot);
    setPending(undefined);
  }
  const dirty=current!==saved,storedPublished=(JSON.parse(saved) as [string,string,string[],boolean])[3],captionError=captionDraftError(captions);
  const blocker=useBlocker(!deleting&&(dirty||busy));
  if(deleting&&!busy&&fetcher.data?.error)setDeleting(false);
  useEffect(()=>{
    if(!dirty&&!busy)return;
    const listener=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    window.addEventListener("beforeunload",listener);
    return()=>window.removeEventListener("beforeunload",listener);
  },[dirty,busy]);
  const save=(next=published)=>{if(busy||captionError)return;setPublished(next);setPending({snapshot:JSON.stringify([title,playlist,products,next,thumbnail,transcript,timing,captions]),previous:fetcher.data});fetcher.submit({intent:"save",handle:video.handle,title,playlist,products:JSON.stringify(products),published:String(next),thumbnail,transcript,timing:JSON.stringify(timing),captions},{method:"POST"});};
  const discard=()=>{const [t,l,p,b,h,tr,ti,cc]=JSON.parse(saved) as [string,string,string[],boolean,string,string,Video["timing"],string];setTitle(t);setPlaylist(l);setProducts(p);setPublished(b);setThumbnail(h);setTranscript(tr);setTiming(ti);setCaptions(cc);};
  useEffect(()=>{void (dirty?shopify.saveBar.show("reeltap-editor"):shopify.saveBar.hide("reeltap-editor")).catch(()=>{});},[dirty,shopify]);
  useEffect(()=>()=>{void shopify.saveBar.hide("reeltap-editor").catch(()=>{});},[shopify]);
  async function pick(){
    try{
      const selected=await shopify.resourcePicker({type:"product",multiple:10,selectionIds:products.map(id=>({id}))});
      if(selected){setProducts(selected.map(p=>p.id));setProductLabels(old=>({...old,...Object.fromEntries(selected.map(p=>[p.id,p.title]))}));setTiming(old=>old.filter(t=>selected.some(p=>p.id===t.product)));setPickerError("");}
    }catch{setPickerError("Unable to open the product picker. Try again.");}
  }
  return <>
    {createElement("ui-save-bar",{id:"reeltap-editor"},createElement("button",{variant:"primary",disabled:busy||Boolean(captionError),onClick:()=>save()} as {variant:string;disabled:boolean;onClick:()=>void},"Save"),createElement("button",{disabled:busy,onClick:discard},"Discard"))}
    <s-section><div className="rt-studio-header"><div><s-badge tone={storedPublished?"success":"neutral"}>{storedPublished?"Published":"Draft"}</s-badge><span>{video.platform}</span>{video.permalink&&<s-link href={video.permalink} target="_blank">Original video</s-link>}</div><s-stack direction="inline" gap="base"><s-button disabled={busy||!dirty||Boolean(captionError)} onClick={()=>save()}>Save changes</s-button><s-button variant="primary" disabled={busy||Boolean(captionError)} onClick={()=>save(!storedPublished)}>{storedPublished?"Unpublish":"Publish video"}</s-button><s-link href={"/app/campaigns?video="+encodeURIComponent(video.handle)}>Schedule</s-link></s-stack></div>{fetcher.data&&<s-banner tone={fetcher.data.error?"critical":"success"}>{fetcher.data.message}</s-banner>}{captionError&&<s-banner tone="warning">Complete the caption edits before saving. <s-button onClick={()=>{setPanel("captions");setFocusMode(false);}}>Review captions</s-button></s-banner>}{blocker.state==="blocked"&&<s-banner tone="warning">{busy?"Saving video — stay here until the request finishes.":"You have unsaved changes."} <s-button onClick={()=>blocker.reset()}>Keep editing</s-button><s-button disabled={busy} onClick={()=>{void shopify.saveBar.hide("reeltap-editor").catch(()=>{});blocker.proceed();}}>Discard and leave</s-button></s-banner>}</s-section>
    <div className="rt-studio-tools"><button type="button" className="rt-quiet-button" aria-pressed={focusMode} onClick={()=>setFocusMode(!focusMode)}>{focusMode?"Show editing tools":"Focus preview"}</button></div><div className={"rt-studio"+(focusMode?" rt-studio-focus":"")}>
      <section className="rt-studio-canvas" aria-label="Video preview and timeline">
        {video.platform==="shopify"?<Timeline src={preview.url} cover={image?.image?.url||preview.cover} cues={timing} products={products} labels={productLabels} onChange={setTiming} captions={captions}/>:<div className="rt-studio-social">{preview.cover&&<img src={preview.cover} alt="" loading="lazy"/>}<p>Social playback is provided by {video.platform}.</p>{video.permalink&&<s-button href={video.permalink} target="_blank">Preview original</s-button>}</div>}
      </section>
      <section className="rt-studio-inspector" aria-label="Video settings" hidden={focusMode}>
        <div className="rt-workspace-nav" role="group" aria-label="Editing tools">{[["products","Products"],["cover","Cover"],["captions","Captions"],["details","Details"]].map(([id,label])=><button className="rt-tab-button" type="button" key={id} aria-pressed={panel===id} onClick={()=>setPanel(id)}>{label}</button>)}</div>
        <div hidden={panel!=="products"}><s-stack gap="base"><div className="rt-section-head"><h3>Tagged products · {products.length}</h3><s-button variant="primary" onClick={pick} disabled={busy}>Tag products</s-button></div>
        {products.length?products.map(id=><div className="rt-product-editor-row" key={id}><span>{productLabels[id]||id}</span><s-button disabled={busy} onClick={()=>{setProducts(products.filter(p=>p!==id));setTiming(timing.filter(t=>t.product!==id));}}>Remove</s-button></div>):<s-paragraph>Choose products customers can shop from this video.</s-paragraph>}
        {pickerError&&<s-banner tone="critical">{pickerError}</s-banner>}
        <details className="rt-disclosure"><summary>Suggest products</summary><s-stack gap="base"><s-button disabled={suggest.state!=="idle"} onClick={()=>suggest.submit({text:[title,video.sourceCaption,transcript].join(" ")},{method:"POST",action:"/app/suggestions"})}>Find matches</s-button>{suggest.data?.error&&<s-banner tone="warning">{suggest.data.error}</s-banner>}{suggest.data&&!suggest.data.error&&!suggest.data.suggestions.length&&<s-paragraph>No confident matches. Tag products manually.</s-paragraph>}{suggest.data?.suggestions.map(p=><div key={p.id} className="rt-product-editor-row">{p.cover&&<img src={p.cover} alt="" width="44" height="44"/>}<span>{p.title}<small>{p.reason}</small></span><s-button disabled={products.includes(p.id)||products.length>=10} onClick={()=>{setProducts([...products,p.id]);setProductLabels({...productLabels,[p.id]:p.title});}}>{products.includes(p.id)?"Tagged":"Add"}</s-button></div>)}</s-stack></details>
        {video.platform==="shopify"&&<details className="rt-disclosure"><summary>Precise hotspot settings</summary>{timing.map((cue,i)=><div key={i} className="rt-caption-row"><s-select label="Product" value={cue.product} onChange={e=>setTiming(old=>old.map((t,j)=>j===i?{...t,product:e.currentTarget.value}:t))}>{products.map(id=><s-option key={id} value={id}>{productLabels[id]||id}</s-option>)}</s-select><div className="rt-numeric-fields">{(["start","end","x","y"] as const).map(key=><label key={key}>{key==="start"?"Start (s)":key==="end"?"End (s)":key==="x"?"Horizontal %":"Vertical %"}<input type="number" step=".1" value={cue[key]} onChange={e=>{const value=e.currentTarget.valueAsNumber;if(Number.isFinite(value))setTiming(old=>old.map((t,j)=>j===i?{...t,[key]:value}:t));}}/></label>)}</div><s-button onClick={()=>setTiming(old=>old.filter((_,j)=>j!==i))}>Remove cue</s-button></div>)}<s-button disabled={!products.length||timing.length>=30} onClick={()=>setTiming(old=>[...old,{product:products[0],start:0,end:5,x:50,y:40}])}>Add timed product</s-button></details>}
        </s-stack></div>
        <div hidden={panel!=="cover"}><s-stack gap="base"><s-select label="Cover image" value={thumbnail} onChange={e=>setThumbnail(e.currentTarget.value)}><s-option value="">Default cover</s-option>{thumbnail&&!image&&<s-option value={thumbnail}>Selected cover</s-option>}{images.map(item=><s-option key={item.id} value={item.id}>{item.alt||"Image "+item.id.split("/").pop()}</s-option>)}</s-select><s-button onClick={()=>setBrowse(!browse)}>{browse?"Close image browser":"Browse Shopify Files"}</s-button>{browse&&<MediaPicker kind="image" onSelect={item=>{setThumbnail(item.id);setBrowse(false);}}/>}{image?.image?.url&&<img className="rt-cover-preview" src={image.image.url} alt="Selected cover"/>}{video.platform==="shopify"&&<FrameStudio handle={video.handle} vision={ai.vision} products={products} onCover={setThumbnail} onProduct={p=>{setProducts([...products,p.id]);setProductLabels({...productLabels,[p.id]:p.title});}}/>}</s-stack></div>
        <div hidden={panel!=="captions"}><s-stack gap="base">{video.platform==="shopify"&&<CaptionEditor value={captions} onChange={setCaptions}/>}<s-text-area label="Video transcript" value={transcript} onInput={e=>setTranscript(e.currentTarget.value)}/>{video.platform==="shopify"&&<details className="rt-disclosure"><summary>AI assistance (optional)</summary><AiAssist handle={video.handle} available={ai} products={products} onAdd={p=>{setProducts([...products,p.id]);setProductLabels({...productLabels,[p.id]:p.title});}} onTranscript={setTranscript} onCaptions={setCaptions}/></details>}</s-stack></div>
        <div hidden={panel!=="details"}><s-stack gap="base"><s-text-field label="Video title" value={title} onInput={e=>setTitle(e.currentTarget.value)}/><s-text-field label="Collection label (optional)" value={playlist} onInput={e=>setPlaylist(e.currentTarget.value)}/><s-checkbox label="Published on storefront" checked={published} onChange={e=>setPublished(e.currentTarget.checked)}/><s-button disabled={busy||!dirty} onClick={discard}>Discard changes</s-button><details className="rt-disclosure"><summary>Remove video</summary><s-button disabled={busy} onClick={()=>setConfirmRemove(!confirmRemove)}>Remove library entry</s-button>{confirmRemove&&<s-banner tone="warning">Remove this library entry? Original media is retained. <s-button disabled={busy} onClick={async()=>{await shopify.saveBar.hide("reeltap-editor").catch(()=>{});setDeleting(true);fetcher.submit({intent:"delete",handle:video.handle},{method:"POST"});}}>Confirm removal</s-button></s-banner>}</details></s-stack></div>
      </section>
    </div>
    </>;
}

export default function VideoDetails(){
  const {video,images,names,preview,ai}=useLoaderData<typeof loader>();
  return <s-page heading={video.title} inlineSize="large"><s-link slot="breadcrumb-actions" href="/app/videos">Video library</s-link><VideoEditor key={video.id} video={video} images={images} names={names} preview={preview} ai={ai}/></s-page>;
}
