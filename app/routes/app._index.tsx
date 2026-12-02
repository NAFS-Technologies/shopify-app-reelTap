import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import {report} from "../reeltap/analytics.server";
import { listVideos, videoView } from "../reeltap/shopify-content.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  const [page,stats]=await Promise.all([listVideos(admin),report(session.shop,30)]);
  return {videos:page.nodes.map(videoView),more:page.pageInfo.hasNextPage,stats};
}
export default function Overview(){
  const {videos,more,stats}=useLoaderData<typeof loader>();
  const published=videos.filter(v=>v.published).length;
  return <s-page heading="ReelTap">
    <s-button slot="primary-action" variant="primary" href="/app/import">Add videos</s-button>
    <s-section heading="Your video commerce workspace">
      <s-paragraph>Manage content, merchandising and performance in one place.</s-paragraph>
      <s-stack direction="inline" gap="base">
        <s-button href="/app/videos" variant="primary">Manage videos</s-button>
        <s-button href="/app/onboarding">Guided setup</s-button>
      </s-stack>
    </s-section>
    <s-section heading={more?"Latest library entries (first 50)":"Video library"}>
      <s-stack direction="inline" gap="large">
        <s-box padding="base" borderWidth="base" borderRadius="base"><s-heading>{videos.length} videos</s-heading></s-box>
        <s-box padding="base" borderWidth="base" borderRadius="base"><s-heading>{published} published</s-heading></s-box>
        <s-box padding="base" borderWidth="base" borderRadius="base"><s-heading>{videos.length-published} drafts</s-heading></s-box>
      </s-stack>
    </s-section>
    <s-section heading="Performance · last 30 days"><div className="rt-kpis">{[["Player opens",stats.counts.open||0],["Items added",stats.counts.add_to_cart||0],["Tagged paid orders",stats.orders]].map(([name,value])=><div className="rt-kpi" key={name}><span>{name}</span><strong>{Number(value).toLocaleString()}</strong></div>)}{stats.sales.map(s=><div key={s.currency} className="rt-kpi"><span>Attributed merchandise · {s.currency}</span><strong>{s.amount.toLocaleString(undefined,{style:"currency",currency:s.currency})}</strong></div>)}</div><s-link href="/app/analytics">View analytics</s-link></s-section>
    <s-section heading="Setup checklist"><s-link href="/app/onboarding">Continue guided setup</s-link>
      <s-ordered-list>
        <s-list-item>{videos.length?"Video library created":"Import your first video"} · <s-link href="/app/import">Add videos</s-link></s-list-item>
        <s-list-item>{published?"Published videos available":"Tag products and publish"} · <s-link href="/app/videos">Manage library</s-link></s-list-item>
        <s-list-item>Set up storefront placement · <s-link href="/app/additional">Widgets</s-link></s-list-item>
      </s-ordered-list>
    </s-section>
  </s-page>;
}
