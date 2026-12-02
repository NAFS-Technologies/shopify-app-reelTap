import {reserveUsage} from "../reeltap/quota.server";
import {useState} from "react";
import {mediaByIds} from "../reeltap/library.server";
import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {useFetcher,useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import {createIntake,revokeIntake,intakeStatus,moderateSubmission} from "../reeltap/ugc.server";
export async function loader({request}:LoaderFunctionArgs){const {admin,session}=await authenticate.admin(request),data=await intakeStatus(session.shop);const files=await mediaByIds(admin,data.items.flatMap(i=>i.fileId?[i.fileId]:[]),true);return {...data,items:data.items.map(i=>({...i,preview:i.fileId?files.get(i.fileId)?.sources?.find(s=>s.mimeType==="video/mp4")?.url||"":""}))};}
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request),f=await request.formData(),intent=String(f.get("intent")||"");
  try{
    if(intent==="create"){await requireActivePlan(admin,session.shop);return {error:false,message:"New submission link created. Copy it now.",url:await createIntake(session.shop,f.get("allowUploads")==="true")};}
    if(intent==="revoke"){await revokeIntake(session.shop);return {error:false,message:"Submission link disabled."};}
    if(intent==="approve"){await requireActivePlan(admin,session.shop);await reserveUsage(admin,session.shop,"imports");}
    await moderateSubmission(admin,session.shop,String(f.get("id")||""),intent);
    return {error:false,message:"Submission updated. Approved new videos are imported as drafts."};
  }catch(e){return {error:true,message:e instanceof Error?e.message:"Request failed."};}
}
export default function Creators(){
  const {active,items}=useLoaderData<typeof loader>(),f=useFetcher<typeof action>(),busy=f.state!=="idle";
  const url=f.data&&"url" in f.data?f.data.url:null;const [allowUploads,setAllowUploads]=useState(false);
  return <s-page heading="Creators & UGC"><s-button slot="primary-action" href="/app/creator-terms">Creator terms</s-button><s-section heading="Collect videos"><s-paragraph>Share an expiring submission link with creators or customers. Submitted videos stay in the moderation queue; only approved submissions become drafts. Rejected or abandoned Shopify files are not deleted automatically; review and remove unwanted files in Shopify Content → Files.</s-paragraph><s-checkbox label="Allow customer file uploads (Shopify CDN files may be public before review)" checked={allowUploads} onChange={e=>setAllowUploads(e.currentTarget.checked)}/><s-stack direction="inline" gap="base"><s-button variant="primary" disabled={busy} onClick={()=>f.submit({intent:"create",allowUploads:String(allowUploads)},{method:"POST"})}>{active?"Rotate submission link":"Create submission link"}</s-button>{active&&<s-button disabled={busy} onClick={()=>f.submit({intent:"revoke"},{method:"POST"})}>Disable link</s-button>}</s-stack>{active&&<s-paragraph>Expires {new Date(active.expiresAt).toLocaleDateString()} · {active.count}/200 submissions · {active.allowUploads?active.uploadCount+"/20 file upload attempts":"Link submissions only"}</s-paragraph>}{url&&<s-stack direction="inline" gap="base"><s-text>{url}</s-text><s-button onClick={()=>navigator.clipboard.writeText(url)}>Copy link</s-button></s-stack>}{f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}</s-section>
    <s-section heading="Moderation inbox">{items.length?items.map(item=><s-box key={item.id} padding="base" borderWidth="base"><s-stack gap="small"><s-heading>{item.creator}</s-heading>{item.permalink.startsWith("upload:")?item.preview?<video src={item.preview} controls preload="none" playsInline style={{maxWidth:"100%",maxHeight:280}}><track kind="captions"/></video>:<s-text>Shopify video processing or upload incomplete. Refresh to check.</s-text>:<s-link href={item.permalink} target="_blank">Review original video</s-link>}<s-text>{new Date(item.createdAt).toLocaleDateString()} · Rights attested by submitter</s-text><s-badge>{item.status}</s-badge><s-stack direction="inline" gap="base">{item.status==="pending"&&<><s-button disabled={busy} onClick={()=>f.submit({intent:"approve",id:item.id},{method:"POST"})}>Approve as draft</s-button><s-button disabled={busy} onClick={()=>f.submit({intent:"reject",id:item.id},{method:"POST"})}>Reject</s-button></>}<s-button disabled={busy||item.status==="processing"||item.status==="uploading"} onClick={()=>f.submit({intent:"delete",id:item.id},{method:"POST"})}>Remove record</s-button></s-stack></s-stack></s-box>):<s-paragraph>No submissions yet.</s-paragraph>}</s-section></s-page>;
}
