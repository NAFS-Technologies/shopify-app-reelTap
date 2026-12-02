import { useState } from "react";
import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useFetcher,useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { listSources,getField,instagramConfigured,saveSource,removeSource,syncInstagram } from "../reeltap/shopify-content.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  const sync=await db.reelSyncState.findUnique({where:{shop:session.shop}});
  const sources=await listSources(admin);
  return {configured:instagramConfigured(),sync:sync?{status:sync.status,lastRun:sync.lastRun?.toISOString()||null,nextRun:sync.nextRun.toISOString()}:null,sources:sources.nodes.map(s=>getField(s,"username"))};
}
export async function action({request}:ActionFunctionArgs){
  const {admin}=await authenticate.admin(request);
  const f=await request.formData(),username=String(f.get("username")||""),intent=String(f.get("intent")||"");
  try{
    if(intent==="remove"){await removeSource(admin,username);return {error:false,message:"Source removed. Existing drafts remain."};}
    if(intent!=="sync")throw new Error("Unknown action.");
    const existing=await listSources(admin);
    if(!existing.nodes.some(s=>getField(s,"username")===username.trim().replace(/^@/,"").toLowerCase())&&String(f.get("rights"))!=="true")throw new Error("Confirm your permission to display this account’s content.");
    const result=await syncInstagram(admin,username);
    await saveSource(admin,username);
    return {error:false,message:result.added+" imported, "+result.skipped+" already in library."};
  }catch(error){return {error:true,message:error instanceof Error?error.message:"Sync failed."};}
}
export default function Integrations(){
  const {configured,sources,sync}=useLoaderData<typeof loader>(), f=useFetcher<typeof action>(),[username,setUsername]=useState(""),[rights,setRights]=useState(false);
  return <s-page heading="Integrations">
    <s-section heading="Instagram">
      {sync&&<s-paragraph>Scheduled refresh: {sync.status}. Last run: {sync.lastRun?new Date(sync.lastRun).toLocaleString():"Not yet"}. Next eligible run: {new Date(sync.nextRun).toLocaleString()}.</s-paragraph>}
      <s-paragraph>Discover the latest 25 posts of an eligible public Business or Creator account using centrally authorized Meta Business Discovery. No merchant Instagram login is required.</s-paragraph>
      {!configured&&<s-banner tone="warning">Discovery is unavailable until ReelTap has configured and approved Meta credentials. Individual Reel links still work.</s-banner>}
      <s-stack direction="block" gap="base">
        <s-text-field label="Instagram username" value={username} onInput={e=>setUsername(e.currentTarget.value)} placeholder="@yourbrand"/>
        <s-checkbox label="I have permission to display videos from this account." checked={rights} onChange={e=>setRights(e.currentTarget.checked)}/>
        <s-button variant="primary" disabled={!configured||!username.trim()||!rights||f.state!=="idle"} onClick={()=>f.submit({intent:"sync",username,rights:String(rights)},{method:"POST"})}>Fetch new videos</s-button>
        {f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}
        {sources.map(name=><s-stack key={name} direction="inline" gap="base"><s-text>@{name}</s-text><s-button disabled={!configured||f.state!=="idle"} onClick={()=>f.submit({intent:"sync",username:name},{method:"POST"})}>Sync now</s-button><s-button disabled={f.state!=="idle"} onClick={()=>f.submit({intent:"remove",username:name},{method:"POST"})}>Disconnect</s-button></s-stack>)}
      </s-stack>
    </s-section>
    <s-section heading="TikTok"><s-paragraph>Import public video URLs without OAuth. Username-based discovery is not enabled: no authorized commercial API has been configured.</s-paragraph><s-link href="/app/videos">Import video links</s-link></s-section>
  </s-page>;
}
