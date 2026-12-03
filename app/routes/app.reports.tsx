import WorkspaceNav from "../reeltap/WorkspaceNav";
import {useState} from "react";
import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {useFetcher,useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {reportInbox,weeklyReport,freezeCreatorWeek} from "../reeltap/weekly.server";
import {creatorReport} from "../reeltap/creator.server";
import {closedWeek} from "../reeltap/week.mjs";
export async function loader({request}:LoaderFunctionArgs){
 const {admin,session}=await authenticate.admin(request),period=closedWeek();
 const [inbox,review]=await Promise.all([reportInbox(session.shop),creatorReport(admin,session.shop,period.start,period.end)]);
 return {...inbox,week:period.week,review};
}
export async function action({request}:ActionFunctionArgs){
 const {admin,session}=await authenticate.admin(request),form=await request.formData();
 try{
 if(form.get("intent")==="refresh")await weeklyReport(session.shop,true);
 else if(form.get("intent")==="freeze"&&form.get("confirmed")==="true")await freezeCreatorWeek(admin,session.shop,String(form.get("week")||""));
 else throw new Error("Confirmation required.");
 return {ok:true,message:"Report saved."};
 }catch(e){return {ok:false,message:e instanceof Error?e.message:"Unable to save report."};}
}
type Weekly={counts:Record<string,number>;orders:number;sales:{currency:string;amount:number}[]};
type Commission={creator:string;currency:string;amount:number;estimate:number|null;rateBps:number|null;reference:string|null};
export default function Reports(){
 const d=useLoaderData<typeof loader>(),f=useFetcher<typeof action>(),[confirmed,setConfirmed]=useState(false),[view,setView]=useState("performance");
 const busy=f.state!=="idle";
 return <s-page heading="Reports & notifications"><WorkspaceNav area="analytics"/><div className="rt-workspace-nav" role="group" aria-label="Reports view">{[["performance","Performance"],["inbox","Action inbox"],["creators","Creator estimates"]].map(([id,label])=><button key={id} type="button" className="rt-tab-button" aria-pressed={view===id} onClick={()=>setView(id)}>{label}</button>)}</div><div hidden={view!=="inbox"}><s-section heading="Action inbox"><s-paragraph>{d.pending} pending submissions · {d.privacy} open privacy requests</s-paragraph>{d.ops.map(o=><s-paragraph key={o.kind}>{o.kind}: {o.status} · {new Date(o.checkedAt).toLocaleString()}</s-paragraph>)}<s-stack direction="inline" gap="base"><s-link href="/app/creators">Moderate submissions</s-link><s-link href="/app/privacy">Privacy requests</s-link><s-link href="/app/health">System health</s-link></s-stack></s-section></div>
 <div hidden={view!=="performance"}><s-section heading="Weekly performance"><details className="rt-disclosure"><summary>Reporting period</summary><s-paragraph>Closed UTC weeks. Scheduler generates the latest completed week; refresh includes later reconciliation.</s-paragraph></details><s-button disabled={busy} onClick={()=>f.submit({intent:"refresh"},{method:"POST"})}>Generate or refresh latest week</s-button>{d.reports.map(r=>{const data=r.data as Weekly;return <s-box key={r.week} padding="base" borderWidth="base"><s-heading>Week of {r.week}</s-heading><s-paragraph>{data.counts.open||0} opens · {data.orders} attributed orders</s-paragraph>{data.sales.map(s=><s-paragraph key={s.currency}>{s.amount.toFixed(2)} {s.currency} attributed merchandise</s-paragraph>)}</s-box>;})}</s-section></div>
 <div hidden={view!=="creators"}><s-section heading="Review creator week"><s-paragraph>Week of {d.week}. Current creator mappings and approved terms are used. Confirm they apply to this period. Records are estimates only, not payment authorization. Late refunds require separate review.</s-paragraph>{d.review.limited&&<s-banner tone="warning">Incomplete creator data. Recording disabled.</s-banner>}{d.review.rows.map(r=><s-paragraph key={r.creator+r.currency}>{r.creator}: {r.estimate===null?"No approved terms":r.estimate.toFixed(2)+" "+r.currency}</s-paragraph>)}<s-checkbox checked={confirmed} onChange={e=>setConfirmed(e.currentTarget.checked)} label="I reviewed the creator mappings, applicable agreement and rates for this week."/><s-button disabled={busy||!confirmed||d.review.limited||!d.review.rows.some(r=>r.estimate!==null)||d.ledger.some(r=>r.week===d.week)} onClick={()=>f.submit({intent:"freeze",confirmed:"true",week:d.week},{method:"POST"})}>Record reviewed week</s-button></s-section>
 <s-section heading="Historical review records">{d.ledger.map(r=><s-box key={r.week} padding="base" borderWidth="base"><s-heading>Week of {r.week}</s-heading>{(r.data as Commission[]).map(c=><s-paragraph key={c.creator+c.currency}>{c.creator}: {c.estimate?.toFixed(2)} {c.currency} · {(c.rateBps||0)/100}% · {c.reference}</s-paragraph>)}</s-box>)}<s-paragraph>Retained for up to 90 days. Customer redaction invalidates historical aggregates to protect privacy.</s-paragraph></s-section></div>{f.data&&<s-banner tone={f.data.ok?"success":"critical"}>{f.data.message}</s-banner>}</s-page>;
}
