import WorkspaceNav from "../reeltap/WorkspaceNav";
import {useState,useRef,useEffect} from "react";
import type {LoaderFunctionArgs,ActionFunctionArgs} from "react-router";
import {useFetcher,useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import {listCampaigns,scheduleCampaign,cancelCampaign} from "../reeltap/campaign.server";
import {getVideo,gql,type Admin} from "../reeltap/shopify-content.server";
import {isTimeZone,localDay,scheduleInstant} from "../reeltap/schedule-time.mjs";
async function shopZone(admin:Admin){try{const result=await gql<{shop:{ianaTimezone:string}}>(admin,"query ReelTapShopZone{shop{ianaTimezone}}");const zone=result.shop.ianaTimezone;return isTimeZone(zone)?zone:"";}catch{return "";}}
import MediaPicker from "../reeltap/MediaPicker";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request),[jobs,storeZone]=await Promise.all([listCampaigns(session.shop),shopZone(admin)]);
  const names=await Promise.all(jobs.map(async j=>({handle:j.handle,title:(await getVideo(admin,j.handle).catch(()=>null))?.title||j.handle})));
  const requested=new URL(request.url).searchParams.get("video");const selected=requested?await getVideo(admin,requested).catch(()=>null):null;return {jobs,storeZone,names:Object.fromEntries(names.map(n=>[n.handle,n.title])),selected:selected?{handle:selected.handle,title:selected.title}:null};
}
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request),f=await request.formData(),v=(k:string)=>String(f.get(k)||"");
  try{
    if(v("intent")==="cancel"){await cancelCampaign(session.shop,v("handle"));return {error:false,message:"Schedule cancelled if not processing."};}
    if(v("intent")!=="schedule"||v("rights")!=="true")throw new Error("Confirm publication rights.");
    const zone=await shopZone(admin);if(!zone||zone!==v("zone"))throw new Error("Store time zone changed or is unavailable. Refresh before scheduling.");
    await requireActivePlan(admin,session.shop);await scheduleCampaign(admin,session.shop,v("handle"),scheduleInstant(v("start"),zone),scheduleInstant(v("end"),zone));
    return {error:false,message:"Schedule saved."};
  }catch(e){return {error:true,message:e instanceof Error?e.message:"Schedule failed."};}
}
export default function Campaigns(){
  const {jobs,names,selected,storeZone}=useLoaderData<typeof loader>(),f=useFetcher<typeof action>(),[handle,setHandle]=useState(selected?.handle||""),[title,setTitle]=useState(selected?.title||""),[start,setStart]=useState(""),[end,setEnd]=useState(""),[rights,setRights]=useState(false),[browse,setBrowse]=useState(false);
  const scheduleDialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(selected?.handle&&!scheduleDialog.current?.open)scheduleDialog.current?.showModal();},[selected?.handle]);
  const zone=storeZone||"UTC";
  const [month,setMonth]=useState(()=>localDay(new Date(),zone).slice(0,7));
  const monthStart=new Date(month+"-01T00:00:00Z"),days=new Date(Date.UTC(monthStart.getUTCFullYear(),monthStart.getUTCMonth()+1,0)).getUTCDate();
  const moveMonth=(amount:number)=>setMonth(new Date(Date.UTC(monthStart.getUTCFullYear(),monthStart.getUTCMonth()+amount,1)).toISOString().slice(0,7));
  const formatDate=(v:string|Date)=>new Date(v).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short",timeZone:zone});
  const [calendarView,setCalendarView]=useState("agenda");
  return <s-page heading="Publishing schedule"><s-button slot="primary-action" variant="primary" onClick={()=>scheduleDialog.current?.showModal()}>Schedule video</s-button><WorkspaceNav area="videos"/><s-section><div className="rt-library-actions"><s-text>{storeZone?"Store time · "+storeZone:"UTC display · store time unavailable"}</s-text><div className="rt-view-switch" role="group" aria-label="Schedule view"><button type="button" className="rt-tab-button" aria-pressed={calendarView==="agenda"} onClick={()=>setCalendarView("agenda")}>Agenda</button><button type="button" className="rt-tab-button" aria-pressed={calendarView==="calendar"} onClick={()=>setCalendarView("calendar")}>Calendar</button></div></div></s-section><div hidden={calendarView!=="calendar"}><s-section heading="Calendar"><div className="rt-section-head"><button type="button" className="rt-quiet-button" onClick={()=>moveMonth(-1)}>Previous month</button><strong>{monthStart.toLocaleDateString(undefined,{month:"long",year:"numeric",timeZone:"UTC"})}</strong><button type="button" className="rt-quiet-button" onClick={()=>moveMonth(1)}>Next month</button></div><div className="rt-calendar">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><span className="rt-calendar-day" key={d}>{d}</span>)}{Array.from({length:monthStart.getUTCDay()},(_,i)=><span key={"empty-"+i}/>)}{Array.from({length:days},(_,i)=>{const day=month+"-"+String(i+1).padStart(2,"0"),events=jobs.flatMap(j=>[{at:j.startAt,kind:"Publish",title:names[j.handle]},{at:j.endAt,kind:"Unpublish",title:names[j.handle]}]).filter(e=>e.at&&localDay(e.at,zone)===day);return <button key={day} type="button" className="rt-calendar-cell" aria-label={day+", "+events.length+" events"} onClick={()=>{setStart(day+"T09:00");scheduleDialog.current?.showModal();}}><span>{i+1}</span>{events.length>0&&<small>{events.length} scheduled</small>}</button>;})}</div></s-section></div><dialog ref={scheduleDialog} className="rt-admin-dialog" aria-labelledby="schedule-title"><div className="rt-section-head"><h2 id="schedule-title">Schedule a video</h2><button type="button" className="rt-icon-button" aria-label="Close" onClick={()=>scheduleDialog.current?.close()}>×</button></div><s-section><s-stack gap="base">
    {storeZone?<s-paragraph>Store time · {storeZone}. Publishes on the next eligible scheduler run.</s-paragraph>:<s-banner tone="warning">Store time zone is unavailable. Refresh before saving a schedule.</s-banner>}
    <s-button onClick={()=>setBrowse(!browse)}>{browse?"Close library":"Choose video"}</s-button>
    {browse&&<MediaPicker kind="library" onSelect={item=>{if(item.handle){setHandle(item.handle);setTitle(item.title);setBrowse(false);}}}/>}
    {title&&<s-text>{title}</s-text>}<details className="rt-disclosure"><summary>Advanced · enter video ID</summary><s-text-field label="Video handle" value={handle} onInput={e=>{setHandle(e.currentTarget.value);setTitle("");}}/></details>
    <label>Publish at (store time) <input type="datetime-local" value={start} onChange={e=>setStart(e.target.value)}/></label><label>Unpublish at (store time) <input type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)}/></label>
    <s-checkbox label="I approve publishing this video and have the necessary rights." checked={rights} onChange={e=>setRights(e.currentTarget.checked)}/>
    <s-button variant="primary" disabled={!storeZone||!handle||(!start&&!end)||!rights||f.state!=="idle"} onClick={()=>f.submit({intent:"schedule",handle,start,end,zone:storeZone,rights:String(rights)},{method:"POST"})}>Save schedule</s-button>
    {f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}{f.data&&!f.data.error&&<s-button onClick={()=>scheduleDialog.current?.close()}>Done</s-button>}
  </s-stack></s-section></dialog><s-section heading="Scheduled videos">{jobs.length?<div className="rt-agenda">{[...jobs].sort((a,b)=>(new Date(a.startAt||a.endAt||0).getTime()-new Date(b.startAt||b.endAt||0).getTime())).map(j=><div key={j.handle} className="rt-agenda-row"><div><strong>{names[j.handle]}</strong><small>{j.startAt?"Publish · "+formatDate(j.startAt):"No publish time"}</small>{j.endAt&&<small>Unpublish · {formatDate(j.endAt)}</small>}</div><s-badge>{j.status}</s-badge><s-button disabled={f.state!=="idle"} onClick={()=>f.submit({intent:"cancel",handle:j.handle},{method:"POST"})}>Cancel schedule</s-button></div>)}</div>:<div className="rt-empty-inline"><p>No videos scheduled.</p><s-button onClick={()=>scheduleDialog.current?.showModal()}>Schedule video</s-button></div>}</s-section></s-page>;
}
