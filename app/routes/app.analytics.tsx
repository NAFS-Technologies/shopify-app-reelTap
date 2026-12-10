import WorkspaceNav from "../reeltap/WorkspaceNav";
import {useState} from "react";
import EngagementTrend from "../reeltap/EngagementTrend";
import {engagementTrend} from "../reeltap/overview.server";
import {csvRows,percentChange} from "../reeltap/report.mjs";
import {requireActivePlan} from "../reeltap/pricing.server";
import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {useFetcher,useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {report,pixelStatus,enablePixel,disablePixel,experimentReport} from "../reeltap/analytics.server";
import {listVideos,videoView,productNames} from "../reeltap/shopify-content.server";
import {acceptDataAgreement,pendingDataAgreement} from "../reeltap/data-agreement.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  const raw=Number(new URL(request.url).searchParams.get("days")),days=[7,30,90].includes(raw)?raw:30;
  const [data,prior,pixel,library,agreement]=await Promise.all([report(session.shop,days),days<=30?report(session.shop,days,days):Promise.resolve(null),pixelStatus(admin,session.shop),listVideos(admin,null,100),pendingDataAgreement(session.shop)]);
  const ids=[...new Set(data.productSales.map(p=>p.id).filter(Boolean))].slice(0,100);
  return {data,prior,pixel,days,agreement,trend:await engagementTrend(session.shop,days),experiments:await experimentReport(session.shop,days),productTitles:await productNames(admin,ids),names:Object.fromEntries(library.nodes.map(v=>{const video=videoView(v);return [video.handle,video.title];}))};
}
export async function action({request}:ActionFunctionArgs){
  const {admin,session,sessionToken}=await authenticate.admin(request);
  const form=await request.formData();
  try{
    if(form.get("intent")==="enable"){
      await requireActivePlan(admin,session.shop);
      await acceptDataAgreement(session.shop,sessionToken.sub,form.get("acceptedAgreement"));
      await enablePixel(admin,session.shop);
    }
    else if(form.get("intent")==="disable")await disablePixel(admin,session.shop);
    else throw new Error("Unknown action.");
    return {error:false,message:"Analytics settings updated."};
  }catch(e){return {error:true,message:e instanceof Error?e.message:"Settings update failed."};}
}
export default function Analytics(){
  const {data,prior,pixel,days,names,productTitles,experiments,trend,agreement}=useLoaderData<typeof loader>(),f=useFetcher<typeof action>(),c=data.counts;
  const [view,setView]=useState("overview");
  const [acceptedAgreement,setAcceptedAgreement]=useState<string|null>(null);
  const format=(rows:{id:string;currency:string;amount:number}[],id:string)=>rows.filter(r=>r.id===id).map(r=>r.amount.toLocaleString(undefined,{style:"currency",currency:r.currency})).join(" · ")||"—";
  const exportCSV=()=>{const rows=[["Video","Title","Impressions","Opens","Plays","Items added","Paid merchandise"],...data.videos.map(v=>[v.id,names[v.id]||v.id,v.metrics.impression||0,v.metrics.open||0,v.metrics.play||0,v.metrics.add_to_cart||0,format(data.videoSales,v.id)])];const url=URL.createObjectURL(new Blob([csvRows(rows)],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="reeltap-video-performance-"+days+"-days.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  const change=prior?percentChange(c.open||0,prior.counts.open||0):null;
  return <s-page heading="Analytics" inlineSize="large"><WorkspaceNav area="analytics"/><s-button slot="secondary-actions" onClick={exportCSV}>Export CSV</s-button>
    <s-section><div className="rt-workspace-nav" role="group" aria-label="Analytics report">{[["overview","Overview"],["videos","Videos"],["products","Products"],["widgets","Widgets"],["experiments","Experiments"],["tracking","Tracking"]].map(([id,label])=><button key={id} type="button" className="rt-tab-button" aria-pressed={view===id} onClick={()=>setView(id)}>{label}</button>)}</div><nav className="rt-view-switch rt-date-switch" aria-label="Report period">{[7,30,90].map(d=><a key={d} href={"/app/analytics?days="+d} aria-current={days===d?"page":undefined}>{d} days</a>)}</nav></s-section><div hidden={view!=="tracking"}><s-section heading="Tracking">
      <s-paragraph>When tracking is enabled, engagement is collected through Shopify’s analytics-consent gate. Cart-line attribution requires both analytics and marketing processing permission and is estimated from authenticated order webhooks. Disabling tracking stops new attribution, while previously attributed orders can still be reconciled.</s-paragraph>
      {agreement&&!pixel.configured&&<p><label><input type="checkbox" checked={acceptedAgreement===agreement} onChange={event=>setAcceptedAgreement(event.currentTarget.checked?agreement:null)} /> I am authorized to accept the <a href="/merchant-data-processing-agreement.html" target="_blank" rel="noreferrer">Merchant Data Processing Agreement</a> for this store.</label>{" "}<a href="/privacy.html" target="_blank" rel="noreferrer">Privacy policy</a></p>}
      <s-stack direction="inline" gap="base"><s-badge tone={pixel.enabled&&pixel.configured?"success":"neutral"}>{pixel.enabled&&pixel.configured?"Pixel active":"Pixel inactive or setup required"}</s-badge>
        <s-button disabled={f.state!=="idle"||!pixel.available||Boolean(!pixel.configured&&agreement&&acceptedAgreement!==agreement)} onClick={()=>f.submit({intent:pixel.configured?"disable":"enable",acceptedAgreement:acceptedAgreement??""},{method:"POST"})}>{pixel.configured?"Disable tracking":"Enable or repair tracking"}</s-button>
      </s-stack>
      {!pixel.available&&<s-banner tone="warning">Pixel status unavailable. Check Shopify extension deployment and access scopes.</s-banner>}
      {f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}
    </s-section>
    </div><div hidden={view!=="overview"}><s-section heading={"Last "+days+" days"}><div className="rt-kpis">{[["Attributed sales (est.)",data.sales.map(s=>s.amount.toLocaleString(undefined,{style:"currency",currency:s.currency})).join(" · ")||"—"],["Player opens",(c.open||0).toLocaleString()],["Items added",(c.add_to_cart||0).toLocaleString()],["Orders from videos",data.orders.toLocaleString()]].map(([label,value])=><div className="rt-kpi" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><div className="rt-section-head"><h3>{"Player opens · last "+days+" complete UTC days"}</h3></div><EngagementTrend points={trend}/>
      {prior&&<s-paragraph>Player opens vs previous {days} days: {change===null?"No prior baseline":(change>=0?"+":"")+change.toFixed(1)+"%"}. </s-paragraph>}
      <div className="rt-funnel"><s-heading>Engagement funnel</s-heading>{[["Impressions",c.impression||0],["Opens",c.open||0],["Product clicks",c.product_click||0],["Items added",c.add_to_cart||0],["Orders from videos",data.orders]].map(([name,value])=><div key={name} style={{margin:"8px 0"}}><div style={{display:"flex",justifyContent:"space-between"}}><span>{name}</span><span>{value}</span></div><div style={{height:8,background:"#e3e3e3",borderRadius:4}}><div style={{width:Math.min(100,Number(value)/Math.max(1,c.impression||0,c.open||0,c.product_click||0,c.add_to_cart||0,data.orders)*100)+"%",height:8,background:"#008060",borderRadius:4}}/></div></div>)}<s-text>Event counts, not unique visitor conversion rates.</s-text></div>
      <details className="rt-disclosure"><summary>All engagement metrics</summary><s-stack direction="inline" gap="base">
        {[["Card impressions",c.impression||0],["Player opens",c.open||0],["Playback starts",c.play||0],["Completed plays",c.complete||0],["Watch seconds",c.watch||0],["Product clicks",c.product_click||0],["Items added",c.add_to_cart||0],["Checkout signals",c.checkout_started||0],["Orders from videos",data.orders],["Assisted checkout signals",c.assisted_checkout||0],["Playback completion %",c.play?Math.min(100,Math.round((c.complete||0)/c.play*100)):0],["Watch seconds per start",c.play?Math.round((c.watch||0)/c.play):0]].map(([name,value])=><s-box key={name} padding="base" borderWidth="base" borderRadius="base"><s-text>{name}</s-text><s-heading>{Number(value).toLocaleString()}</s-heading></s-box>)}
      </s-stack>
    </details></s-section>
    <s-section heading="Attributed sales breakdown">
      <details className="rt-disclosure"><summary>How attribution is calculated</summary><s-paragraph>Estimated retained tagged merchandise, after reported discounts, quantity changes and explicit refunded merchandise subtotals. Cancelled and fully refunded orders are excluded. Unallocated cash-only refunds, tax adjustments, missing webhooks and assisted checkout signals are excluded; this is not net revenue.</s-paragraph></details>
      {data.sales.length?data.sales.map(s=><s-box key={s.currency} padding="base"><s-heading>{s.amount.toLocaleString(undefined,{style:"currency",currency:s.currency})}</s-heading><s-text>{s.quantity} tagged items</s-text></s-box>):<s-paragraph>No attributed paid orders recorded.</s-paragraph>}
    </s-section>
    <s-section heading="Assisted checkouts"><details className="rt-disclosure"><summary>How this is measured</summary><s-paragraph>Optional widget setting. Counts a same-tab checkout completion within 30 minutes of a tagged product link click, with analytics and marketing consent and no directly attributed lines. Cross-origin storage, absent line properties or consent changes can prevent measurement. These are checkout event signals, not verified paid orders or revenue.</s-paragraph></details><s-heading>{c.assisted_checkout||0} observed signals</s-heading></s-section>
    </div><div hidden={view!=="videos"}><s-section heading="Top videos">
      <s-paragraph>Playback-based ratios use observed native and supported TikTok events; missing consent and provider limitations can make them incomplete.</s-paragraph>
      <s-table><s-table-header-row><s-table-header>Video</s-table-header><s-table-header>Opens</s-table-header><s-table-header>Plays</s-table-header><s-table-header>Items added</s-table-header><s-table-header>Paid merchandise</s-table-header></s-table-header-row><s-table-body>{data.videos.map(v=><s-table-row key={v.id}><s-table-cell>{names[v.id]||v.id}</s-table-cell><s-table-cell>{v.metrics.open||0}</s-table-cell><s-table-cell>{v.metrics.play||0}</s-table-cell><s-table-cell>{v.metrics.add_to_cart||0}</s-table-cell><s-table-cell>{format(data.videoSales,v.id)}</s-table-cell></s-table-row>)}</s-table-body></s-table>
    </s-section>
    </div><div hidden={view!=="products"}><s-section heading="Product performance"><s-paragraph>Product-level attribution is available for new or reconciled paid orders with Shopify product IDs. Older records may only have video-level attribution.</s-paragraph>{data.productSales.length?<s-table><s-table-header-row><s-table-header>Product</s-table-header><s-table-header>Items</s-table-header><s-table-header>Paid merchandise</s-table-header></s-table-header-row><s-table-body>{data.productSales.slice(0,100).map(p=><s-table-row key={p.id+p.currency}><s-table-cell>{productTitles[p.id]||p.id}</s-table-cell><s-table-cell>{p.quantity}</s-table-cell><s-table-cell>{p.amount.toLocaleString(undefined,{style:"currency",currency:p.currency})}</s-table-cell></s-table-row>)}</s-table-body></s-table>:<s-paragraph>No product-level attribution yet.</s-paragraph>}</s-section>
    </div><div hidden={view!=="experiments"}><s-section heading="CTA experiments"><s-paragraph>One observation per consented browser-tab session and widget; success means at least one successful ReelTap cart addition. The interval is exploratory, not a purchase-lift guarantee or an automatic winner. Repeated sessions, consent changes and incomplete events can bias results.</s-paragraph>
      {experiments.length?experiments.map(r=><s-box key={r.widget} padding="base" borderWidth="base"><s-stack gap="small"><s-heading>{r.widget}</s-heading><s-text>A (Shop now): {r.a.converted}/{r.a.sessions} sessions · B (Watch &amp; Shop): {r.b.converted}/{r.b.sessions} sessions</s-text>{r.comparison?<><s-text>Estimated B−A: {(r.comparison.difference*100).toFixed(2)} percentage points · 95% score interval {(r.comparison.low*100).toFixed(2)} to {(r.comparison.high*100).toFixed(2)} pp</s-text><s-badge tone={r.comparison.inconclusive?"warning":"info"}>{r.comparison.imbalance?"Assignment imbalance — investigate":r.comparison.inconclusive?"Inconclusive":"Directional difference — review"}</s-badge></>:<s-text>Insufficient observations.</s-text>}</s-stack></s-box>):<s-paragraph>No eligible experiment sessions yet.</s-paragraph>}</s-section>
    </div><div hidden={view!=="widgets"}><s-section heading="Widget performance"><s-paragraph>Experimental placements use -a (Shop now) and -b (Watch &amp; Shop) suffixes. Compare measured impressions and cart events; the app does not declare statistical winners.</s-paragraph>
      <s-table><s-table-header-row><s-table-header>Placement</s-table-header><s-table-header>Impressions</s-table-header><s-table-header>Opens</s-table-header><s-table-header>Items added</s-table-header><s-table-header>Paid merchandise</s-table-header></s-table-header-row><s-table-body>{data.widgets.map(w=><s-table-row key={w.id}><s-table-cell>{w.id}</s-table-cell><s-table-cell>{w.metrics.impression||0}</s-table-cell><s-table-cell>{w.metrics.open||0}</s-table-cell><s-table-cell>{w.metrics.add_to_cart||0}</s-table-cell><s-table-cell>{format(data.widgetSales,w.id)}</s-table-cell></s-table-row>)}</s-table-body></s-table>
    </s-section>
  </div></s-page>;
}
