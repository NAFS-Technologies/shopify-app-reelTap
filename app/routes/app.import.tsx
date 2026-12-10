import {reserveUsage} from "../reeltap/quota.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import { useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import { listFiles, importSocial } from "../reeltap/shopify-content.server";
import MediaPicker from "../reeltap/MediaPicker";
import UploadVideo from "../reeltap/UploadVideo";
import { uniqueLinks } from "../reeltap/social.mjs";
export async function loader({request}:LoaderFunctionArgs){
  const {admin}=await authenticate.admin(request);
  const source=new URL(request.url).searchParams.get("source");return {files:await listFiles(admin),source:["upload","social","files"].includes(source||"")?source!:"upload"};
}
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  const f=await request.formData(), value=(k:string)=>String(f.get(k)||"");
  try{
    await requireActivePlan(admin,session.shop);
    switch(value("intent")){
      case "social":{
        if(value("rights")!=="true")throw new Error("Confirm that you have permission to display the videos.");
        let added=0,skipped=0;const errors:string[]=[];
        const links=uniqueLinks(value("links"));await reserveUsage(admin,session.shop,"imports",links.length);
        for(const link of links){
          try{if(await importSocial(admin,link))added++;else skipped++;}
          catch(error){errors.push(error instanceof Error?error.message:"Import failed.");}
        }
        return {message:added+" imported, "+skipped+" already in library"+(errors.length?", "+errors.length+" failed. "+errors.join(" | "):"."),error:errors.length>0};
      }
      default:throw new Error("Unknown action.");
    }
  }catch(error){return {message:error instanceof Error?error.message:"Request failed.",error:true};}
}

export default function ImportVideos(){
  const {files,source}=useLoaderData<typeof loader>();
  const social=useFetcher<typeof action>();
  const shopify=useAppBridge();
  const [importing,setImporting]=useState(false);
  const [fileResult,setFileResult]=useState<{message:string;error:boolean}|null>(null);
  const [links,setLinks]=useState(""),[file,setFile]=useState(""),[title,setTitle]=useState(""),[rights,setRights]=useState(false),[browse,setBrowse]=useState(false),[selectedTitle,setSelectedTitle]=useState(""),[mode,setMode]=useState(source);
  async function importShopifyFile() {
    if (!file || importing) return;
    setImporting(true);
    setFileResult(null);
    try {
      const idToken = await shopify.idToken();
      const response = await fetch("/app/import-file", {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}`, Accept: "application/json" },
        body: new URLSearchParams({ file, title }),
      });
      const result = await response.json();
      if (typeof result.message !== "string") throw new Error("ReelTap returned an unexpected response.");
      setFileResult({ message: result.message, error: !response.ok || result.error === true });
    } catch {
      setFileResult({ message: "Could not import the video. Reload ReelTap and try again.", error: true });
    } finally {
      setImporting(false);
    }
  }

  return <s-page heading="Add videos">
    <s-link slot="breadcrumb-actions" href="/app/videos">Video library</s-link>
    <div className="rt-import-header"><s-text>{mode==="upload"?"Upload from device":mode==="social"?"Import from a link":"Choose from Shopify Files"}</s-text><details className="rt-compact-disclosure"><summary>Change source</summary><div className="rt-toolbar">{[["upload","Upload video"],["social","Instagram / TikTok"],["files","Shopify Files"]].filter(([key])=>key!==mode).map(([key,label])=><s-button key={key} onClick={()=>setMode(key)}>{label}</s-button>)}<s-link href="/app/integrations">Connected accounts</s-link></div></details></div>
    <div hidden={mode!=="upload"}><UploadVideo/></div>
    <div hidden={mode!=="social"}><s-section heading="Import social videos">
      <s-stack direction="block" gap="base">
        <s-text-area label="Public Instagram Reel and TikTok links (one per line, up to 25)" value={links} onInput={e=>setLinks(e.currentTarget.value)} placeholder="https://www.instagram.com/reel/…/"/>
        <s-checkbox label="I have permission to display these videos on my store." checked={rights} onChange={e=>setRights(e.currentTarget.checked)}/>
        <s-button variant="primary" disabled={!rights||!links.trim()||social.state!=="idle"} onClick={()=>social.submit({intent:"social",links,rights:String(rights)},{method:"POST"})}>Import as drafts</s-button>
        {social.data&&<s-banner tone={social.data.error?"critical":"success"}>{social.data.message}</s-banner>}
      </s-stack>
    </s-section></div>
    <div hidden={mode!=="files"}><s-section heading="Shopify Files">
      <s-paragraph>Upload original videos in Shopify Content → Files, then select a ready video below.</s-paragraph>
      <s-stack direction="block" gap="base">
        <s-button onClick={()=>setBrowse(!browse)}>{browse?"Close file browser":"Browse all Shopify videos"}</s-button>{browse&&<MediaPicker kind="video" onSelect={item=>{setFile(item.id);setSelectedTitle(item.title);setBrowse(false);}}/>}
        <s-select label="Video" value={file} onChange={e=>setFile(e.currentTarget.value)}><s-option value="">Select a video</s-option>{file&&!files.some(f=>f.id===file)&&<s-option value={file}>{selectedTitle||"Selected video"}</s-option>}{files.map(f=><s-option key={f.id} value={f.id}>{f.alt||"Video "+f.id.split("/").pop()}</s-option>)}</s-select>
        <s-text-field label="Title (optional)" value={title} onInput={e=>setTitle(e.currentTarget.value)}/>
        <s-button disabled={!file||importing} onClick={importShopifyFile}>{importing?"Importing…":"Import Shopify video"}</s-button>
        {fileResult&&<s-banner tone={fileResult.error?"critical":"success"}>{fileResult.message}</s-banner>}
      </s-stack>
    </s-section>
  </div></s-page>;
}
