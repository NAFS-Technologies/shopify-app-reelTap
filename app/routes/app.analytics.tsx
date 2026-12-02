import {requireActivePlan} from "../reeltap/pricing.server";
import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {useFetcher,useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {report,pixelStatus,enablePixel,disablePixel} from "../reeltap/analytics.server";
import {listVideos,videoView} from "../reeltap/shopify-content.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  const raw=Number(new URL(request.url).searchParams.get("days")),days=[7,30,90].includes(raw)?raw:30;
  const [data,pixel,library]=await Promise.all([report(session.shop,days),pixelStatus(admin,session.shop),listVideos(admin)]);
  return {data,pixel,days,names:Object.fromEntries(library.nodes.map(v=>{const video=videoView(v);return [video.handle,video.title];}))};
}
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  const form=await request.formData();
  try{
    if(form.get("intent")==="enable"){await requireActivePlan(admin,session.shop);await enablePixel(admin,session.shop);}
    else if(form.get("intent")==="disable")await disablePixel(admin,session.shop);
    else throw new Error("Unknown action.");
    return {error:false,message:"Analytics settings updated."};
  }catch(e){return {error:true,message:e instanceof Error?e.message:"Settings update failed."};}
}
export default function Analytics(){
  const {data,pixel,days,names}=useLoaderData<typeof loader>(),f=useFetcher<typeof action>(),c=data.counts;
  const format=(rows:{id:string;currency:string;amount:number}[],id:string)=>rows.filter(r=>r.id===id).map(r=>r.amount.toLocaleString(undefined,{style:"currency",currency:r.currency})).join(" · ")||"—";
  return <s-page heading="Analytics">
    <s-section heading="Tracking">
      <s-paragraph>When tracking is enabled, engagement is collected through Shopify’s analytics-consent gate. Cart-line attribution requires both analytics and marketing processing permission and is estimated from authenticated order webhooks. Disabling tracking stops new attribution, while previously attributed orders can still be reconciled.</s-paragraph>
      <s-stack direction="inline" gap="base"><s-badge tone={pixel.enabled&&pixel.configured?"success":"neutral"}>{pixel.enabled&&pixel.configured?"Pixel active":"Pixel inactive or setup required"}</s-badge>
        <s-button disabled={f.state!=="idle"||!pixel.available} onClick={()=>f.submit({intent:pixel.configured?"disable":"enable"},{method:"POST"})}>{pixel.configured?"Disable tracking":"Enable or repair tracking"}</s-button>
      </s-stack>
      {!pixel.available&&<s-banner tone="warning">Pixel status unavailable. Check Shopify extension deployment and access scopes.</s-banner>}
      {f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}
    </s-section>
    <s-section heading={"Last "+days+" days"}>
      <s-stack direction="inline" gap="base">{[7,30,90].map(d=><s-button key={d} href={"/app/analytics?days="+d} variant={days===d?"primary":"secondary"}>{d} days</s-button>)}</s-stack>
      <s-stack direction="inline" gap="base">
        {[["Card impressions",c.impression||0],["Player opens",c.open||0],["Playback starts",c.play||0],["Completed plays",c.complete||0],["Watch seconds",c.watch||0],["Product clicks",c.product_click||0],["Items added",c.add_to_cart||0],["Checkout signals",c.checkout_started||0],["Tagged paid orders",data.orders],["Playback completion %",c.play?Math.min(100,Math.round((c.complete||0)/c.play*100)):0],["Watch seconds per start",c.play?Math.round((c.watch||0)/c.play):0]].map(([name,value])=><s-box key={name} padding="base" borderWidth="base" borderRadius="base"><s-text>{name}</s-text><s-heading>{Number(value).toLocaleString()}</s-heading></s-box>)}
      </s-stack>
    </s-section>
    <s-section heading="Direct attributed merchandise">
      <s-paragraph>Estimated retained tagged merchandise, after reported discounts and quantity changes from order updates. Cancelled and fully refunded orders are excluded. Cash-only partial refunds, tax adjustments, missing webhook deliveries and assisted sales are not included; this is not net revenue.</s-paragraph>
      {data.sales.length?data.sales.map(s=><s-box key={s.currency} padding="base"><s-heading>{s.amount.toLocaleString(undefined,{style:"currency",currency:s.currency})}</s-heading><s-text>{s.quantity} tagged items</s-text></s-box>):<s-paragraph>No attributed paid orders recorded.</s-paragraph>}
    </s-section>
    <s-section heading="Top videos">
      <s-paragraph>Playback-based ratios use observed native and supported TikTok events; missing consent and provider limitations can make them incomplete.</s-paragraph>
      <s-table><s-table-header-row><s-table-header>Video</s-table-header><s-table-header>Opens</s-table-header><s-table-header>Plays</s-table-header><s-table-header>Items added</s-table-header><s-table-header>Paid merchandise</s-table-header></s-table-header-row><s-table-body>{data.videos.map(v=><s-table-row key={v.id}><s-table-cell>{names[v.id]||v.id}</s-table-cell><s-table-cell>{v.metrics.open||0}</s-table-cell><s-table-cell>{v.metrics.play||0}</s-table-cell><s-table-cell>{v.metrics.add_to_cart||0}</s-table-cell><s-table-cell>{format(data.videoSales,v.id)}</s-table-cell></s-table-row>)}</s-table-body></s-table>
    </s-section>
    <s-section heading="Widget performance">
      <s-table><s-table-header-row><s-table-header>Placement</s-table-header><s-table-header>Impressions</s-table-header><s-table-header>Opens</s-table-header><s-table-header>Items added</s-table-header></s-table-header-row><s-table-body>{data.widgets.map(w=><s-table-row key={w.id}><s-table-cell>{w.id}</s-table-cell><s-table-cell>{w.metrics.impression||0}</s-table-cell><s-table-cell>{w.metrics.open||0}</s-table-cell><s-table-cell>{w.metrics.add_to_cart||0}</s-table-cell><s-table-cell>{format(data.widgetSales,w.id)}</s-table-cell></s-table-row>)}</s-table-body></s-table>
    </s-section>
  </s-page>;
}
