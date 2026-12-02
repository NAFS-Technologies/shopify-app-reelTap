import {useState} from "react";
import type {LoaderFunctionArgs,ActionFunctionArgs} from "react-router";
import {useFetcher,useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import {listCampaigns,scheduleCampaign,cancelCampaign} from "../reeltap/campaign.server";
import {getVideo} from "../reeltap/shopify-content.server";
import MediaPicker from "../reeltap/MediaPicker";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request),jobs=await listCampaigns(session.shop);
  const names=await Promise.all(jobs.map(async j=>({handle:j.handle,title:(await getVideo(admin,j.handle).catch(()=>null))?.title||j.handle})));
  return {jobs,names:Object.fromEntries(names.map(n=>[n.handle,n.title]))};
}
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request),f=await request.formData(),v=(k:string)=>String(f.get(k)||"");
  try{
    if(v("intent")==="cancel"){await cancelCampaign(session.shop,v("handle"));return {error:false,message:"Schedule cancelled if not processing."};}
    if(v("intent")!=="schedule"||v("rights")!=="true")throw new Error("Confirm publication rights.");
    await requireActivePlan(admin,session.shop);await scheduleCampaign(admin,session.shop,v("handle"),v("start"),v("end"));
    return {error:false,message:"Schedule saved."};
  }catch(e){return {error:true,message:e instanceof Error?e.message:"Schedule failed."};}
}
export default function Campaigns(){
  const {jobs,names}=useLoaderData<typeof loader>(),f=useFetcher<typeof action>(),[handle,setHandle]=useState(""),[title,setTitle]=useState(""),[start,setStart]=useState(""),[end,setEnd]=useState(""),[rights,setRights]=useState(false),[browse,setBrowse]=useState(false);
  const iso=(v:string)=>v?v+":00Z":"";
  return <s-page heading="Campaigns"><s-section heading="Schedule a video"><s-stack gap="base">
    <s-paragraph>Times use UTC. The configured scheduler publishes and unpublishes approved videos at the next eligible run. Manual edits do not cancel a schedule.</s-paragraph>
    <s-text-field label="Video handle" value={handle} onInput={e=>{setHandle(e.currentTarget.value);setTitle("");}}/><s-button onClick={()=>setBrowse(!browse)}>{browse?"Close library":"Choose video"}</s-button>
    {browse&&<MediaPicker kind="library" onSelect={item=>{const v=item as typeof item&{handle?:string};if(v.handle){setHandle(v.handle);setTitle(v.title);setBrowse(false);}}}/>}
    {title&&<s-text>{title}</s-text>}
    <label>Publish at (UTC) <input type="datetime-local" value={start} onChange={e=>setStart(e.target.value)}/></label><label>Unpublish at (UTC) <input type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)}/></label>
    <s-checkbox label="I approve publishing this video and have the necessary rights." checked={rights} onChange={e=>setRights(e.currentTarget.checked)}/>
    <s-button variant="primary" disabled={!handle||(!start&&!end)||!rights||f.state!=="idle"} onClick={()=>f.submit({intent:"schedule",handle,start:iso(start),end:iso(end),rights:String(rights)},{method:"POST"})}>Save schedule</s-button>
    {f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}
  </s-stack></s-section><s-section heading="Scheduled campaigns">{jobs.length?jobs.map(j=><s-box key={j.handle} borderWidth="base" padding="base"><s-stack gap="small"><s-heading>{names[j.handle]}</s-heading><s-text>{j.startAt?new Date(j.startAt).toISOString():"No publish time"} · {j.endAt?new Date(j.endAt).toISOString():"No end time"}</s-text><s-badge>{j.status}</s-badge><s-button disabled={f.state!=="idle"} onClick={()=>f.submit({intent:"cancel",handle:j.handle},{method:"POST"})}>Cancel schedule</s-button></s-stack></s-box>):<s-paragraph>No campaigns scheduled.</s-paragraph>}</s-section></s-page>;
}
