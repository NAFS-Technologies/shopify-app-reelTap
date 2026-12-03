import WorkspaceNav from "../reeltap/WorkspaceNav";
import {reserveUsage} from "../reeltap/quota.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import { useState } from "react";
import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useFetcher,useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import {tiktokStatus,startTikTok,confirmTikTok,disconnectTikTok,syncTikTok} from "../reeltap/tiktok.server";
import { listSources,getField,instagramConfigured,saveSource,removeSource,syncInstagram } from "../reeltap/shopify-content.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  const sync=await db.reelSyncState.findUnique({where:{shop:session.shop}});
  const sources=await listSources(admin);
  return {tiktok:await tiktokStatus(session.shop),configured:instagramConfigured(),sync:sync?{status:sync.status,lastRun:sync.lastRun?.toISOString()||null,nextRun:sync.nextRun.toISOString()}:null,sources:sources.nodes.map(s=>getField(s,"username"))};
}
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  const f=await request.formData(),username=String(f.get("username")||""),intent=String(f.get("intent")||"");
  try{
    if(["tiktok-start","tiktok-confirm","tiktok-sync","sync"].includes(intent))await requireActivePlan(admin,session.shop);
    if(intent==="tiktok-start")return {error:false,message:"Open the TikTok authorization page, then return here.",authorize:await startTikTok(session.shop)};
    if(intent==="tiktok-confirm"){await confirmTikTok(session.shop);return {error:false,message:"TikTok connected. Sync now or wait for the configured scheduler."};}
    if(intent==="tiktok-disconnect"){const revoked=await disconnectTikTok(session.shop);return {error:false,message:revoked?"TikTok disconnected.":"Local connection removed. Revoke ReelTap in TikTok settings if it is still listed."};}
    if(intent==="tiktok-sync"){const raw=String(f.get("after")||"");if(raw&&!/^\d{1,16}$/.test(raw))throw new Error("Invalid TikTok page.");const after=raw?Number(raw):undefined;if(after!==undefined&&!Number.isSafeInteger(after))throw new Error("Invalid TikTok cursor.");await reserveUsage(admin,session.shop,"syncs");const result=await syncTikTok(admin,session.shop,after);return {error:false,message:result.added+" imported, "+result.skipped+" skipped.",tiktokNext:result.next};}
    if(intent==="remove"){await removeSource(admin,username);return {error:false,message:"Source removed. Existing drafts remain."};}
    if(intent!=="sync")throw new Error("Unknown action.");
    const existing=await listSources(admin);
    if(!existing.nodes.some(s=>getField(s,"username")===username.trim().replace(/^@/,"").toLowerCase())&&String(f.get("rights"))!=="true")throw new Error("Confirm your permission to display this account’s content.");
    await reserveUsage(admin,session.shop,"syncs");const result=await syncInstagram(admin,username,String(f.get("after")||""));
    await saveSource(admin,username);
    return {error:false,message:result.added+" imported, "+result.skipped+" already in library.",instagramNext:result.next,instagramSource:username};
  }catch(error){return {error:true,message:error instanceof Error?error.message:"Sync failed."};}
}
export default function Integrations(){
  const {configured,sources,sync,tiktok}=useLoaderData<typeof loader>(), f=useFetcher<typeof action>(),[username,setUsername]=useState(""),[rights,setRights]=useState(false);
  const instagramNext=f.data&&"instagramNext" in f.data?f.data.instagramNext:null,instagramSource=f.data&&"instagramSource" in f.data?f.data.instagramSource:null,tiktokNext=f.data&&"tiktokNext" in f.data?f.data.tiktokNext:null;
  return <s-page heading="Connected accounts"><WorkspaceNav area="settings"/>
    <s-section heading="Instagram"><div className="rt-section-head"><s-badge tone={configured?"success":"warning"}>{configured?"Discovery available":"Manual imports only"}</s-badge><s-link href="/app/import?source=social">Paste a link</s-link></div>
      {sync&&<s-paragraph>Scheduled refresh: {sync.status}. Last run: {sync.lastRun?new Date(sync.lastRun).toLocaleString():"Not yet"}. Next eligible run: {new Date(sync.nextRun).toLocaleString()}.</s-paragraph>}
      <details className="rt-disclosure"><summary>How Instagram sync works</summary><s-paragraph>Discover the latest 25 eligible posts using Meta Business Discovery. No merchant Instagram login is required.</s-paragraph></details>
      {!configured&&<s-banner tone="info">Automatic discovery is not available. You can still import individual Reel links.</s-banner>}
      <s-stack direction="block" gap="base">
        <div hidden={!configured}><s-stack gap="base"><s-text-field label="Instagram username" value={username} onInput={e=>setUsername(e.currentTarget.value)} placeholder="@yourbrand"/>
        <s-checkbox label="I have permission to display videos from this account." checked={rights} onChange={e=>setRights(e.currentTarget.checked)}/>
        <s-button variant="primary" disabled={!configured||!username.trim()||!rights||f.state!=="idle"} onClick={()=>f.submit({intent:"sync",username,rights:String(rights)},{method:"POST"})}>Fetch new videos</s-button></s-stack></div>
        {f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}
        {instagramNext&&instagramSource&&<s-button disabled={f.state!=="idle"} onClick={()=>f.submit({intent:"sync",username:instagramSource,after:instagramNext,rights:"true"},{method:"POST"})}>Import older Instagram posts</s-button>}
        {sources.map(name=><s-stack key={name} direction="inline" gap="base"><s-text>@{name}</s-text><s-button disabled={!configured||f.state!=="idle"} onClick={()=>f.submit({intent:"sync",username:name},{method:"POST"})}>Sync now</s-button><s-button disabled={f.state!=="idle"} onClick={()=>f.submit({intent:"remove",username:name},{method:"POST"})}>Disconnect</s-button></s-stack>)}
      </s-stack>
    </s-section>
    <s-section heading="TikTok">
      <details className="rt-disclosure"><summary>How TikTok sync works</summary><s-paragraph>Public video links work without an account connection. Optional automatic sync requires TikTok authorization; arbitrary public username discovery is not supported.</s-paragraph></details>
      <s-stack direction="block" gap="base">
        {!tiktok.configured&&<s-banner tone="info">Automatic sync is unavailable. Import public TikTok links instead.</s-banner>}
        {tiktok.connected&&<s-badge tone={tiktok.expired?"warning":"success"}>{tiktok.expired?"Reconnect required":"Connected"}</s-badge>}
        {tiktok.pending&&<s-banner tone="warning">An account has been authorized{tiktok.accountName?" ("+tiktok.accountName+")":""}. Confirm that you intended to connect this account before ReelTap imports videos.</s-banner>}
        {tiktok.lastSync&&<s-paragraph>Last successful import: {new Date(tiktok.lastSync).toLocaleString()}</s-paragraph>}
        <s-stack direction="inline" gap="base">
          {!tiktok.connected&&!tiktok.pending&&<s-button variant="primary" disabled={!tiktok.configured||f.state!=="idle"} onClick={()=>f.submit({intent:"tiktok-start"},{method:"POST"})}>Prepare connection</s-button>}
          {tiktok.pending&&<s-button variant="primary" disabled={f.state!=="idle"} onClick={()=>f.submit({intent:"tiktok-confirm"},{method:"POST"})}>Confirm connection</s-button>}
          {tiktok.connected&&<s-button disabled={tiktok.expired||f.state!=="idle"} onClick={()=>f.submit({intent:"tiktok-sync"},{method:"POST"})}>Sync videos</s-button>}
          {(tiktok.connected||tiktok.pending)&&<s-button disabled={f.state!=="idle"} onClick={()=>f.submit({intent:"tiktok-disconnect"},{method:"POST"})}>Disconnect</s-button>}
          <s-link href="/app/import?source=social">Import video links</s-link>
        </s-stack>
        {tiktokNext&&<s-button disabled={f.state!=="idle"} onClick={()=>f.submit({intent:"tiktok-sync",after:String(tiktokNext)},{method:"POST"})}>Import older TikTok posts</s-button>}
        {f.data&&"authorize" in f.data&&f.data.authorize&&<s-link href={f.data.authorize} target="_blank">Authorize on TikTok (opens a new tab)</s-link>}
      </s-stack>
    </s-section>
  </s-page>;
}
