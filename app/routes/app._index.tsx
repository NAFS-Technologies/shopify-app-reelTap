import {mediaByIds} from "../reeltap/library.server";
import {safeCover} from "../reeltap/library.mjs";
import AddVideoModal from "../reeltap/AddVideoModal";
import type {LoaderFunctionArgs} from "react-router";
import {useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {report} from "../reeltap/analytics.server";
import {listVideos,videoView} from "../reeltap/shopify-content.server";
import {listWidgets} from "../reeltap/widget.server";
import {engagementTrend} from "../reeltap/overview.server";
import EngagementTrend from "../reeltap/EngagementTrend";
import db from "../db.server";
export async function loader({request}:LoaderFunctionArgs){
 const {admin,session}=await authenticate.admin(request),shop=session.shop;
 const [page,stats,trend,widgets,setup,pending,privacy,issues]=await Promise.all([listVideos(admin),report(shop,30),engagementTrend(shop),listWidgets(admin),db.reelOnboarding.findUnique({where:{shop}}),db.reelSubmission.count({where:{shop,status:"pending"}}),db.reelPrivacyRequest.count({where:{shop,resolvedAt:null}}),db.reelOperation.count({where:{shop,status:{not:"ok"}}})]);
 const videos=page.nodes.map(videoView),recent=videos.slice(0,4),media=await mediaByIds(admin,recent.flatMap(v=>[v.thumbnail,v.fileId])).catch(()=>new Map());
 const recentVideos=recent.map(v=>({...v,cover:safeCover(media.get(v.thumbnail)?.image?.url)||safeCover(media.get(v.fileId)?.preview?.image?.url)||v.socialCover}));
 return {videos,recentVideos,more:page.pageInfo.hasNextPage,stats,trend,hasWidget:widgets.items.length>0,setupComplete:Boolean(setup?.placementConfirmed&&setup.shoppingConfirmed),pending,privacy,issues};
}
export default function Overview(){
 const d=useLoaderData<typeof loader>(),published=d.videos.filter(v=>v.published).length,drafts=d.videos.length-published;
 const kpis=[["Attributed sales (est.)",d.stats.sales.map(s=>s.amount.toLocaleString(undefined,{style:"currency",currency:s.currency})).join(" · ")||"—"],["Player opens",(d.stats.counts.open||0).toLocaleString()],["Items added",(d.stats.counts.add_to_cart||0).toLocaleString()],[d.more?"Published · first 50":"Published videos",published.toLocaleString()]];
 const attention=[{n:drafts,label:d.more?"Drafts in this batch":"Draft videos",url:"/app/videos?status=draft"},{n:d.pending,label:"Submissions to review",url:"/app/creators"},{n:d.privacy,label:"Open privacy requests",url:"/app/privacy"},{n:d.issues,label:"Operational checks needing attention",url:"/app/health"}].filter(a=>a.n>0);
 return <s-page heading="Overview"><s-button slot="primary-action" variant="primary" commandFor="rt-add-videos" command="--show">Add videos</s-button><AddVideoModal/>
 {!d.setupComplete&&<s-section heading="Publish your first shoppable video"><div className="rt-setup-steps">{[{label:"Add a video",done:d.videos.length>0,url:"/app/import"},{label:"Tag and publish",done:published>0,url:"/app/videos"},{label:"Place in your store",done:d.setupComplete,url:"/app/onboarding"}].map((step,i)=><a key={step.label} href={step.url}><span className="rt-step-number">{step.done?"✓":i+1}</span><span>{step.label}</span><span aria-hidden="true">›</span></a>)}</div><s-link href="/app/onboarding">Guided setup</s-link></s-section>}
 <s-section heading="Performance · last 30 days"><div className="rt-kpis">{kpis.map(([label,value])=><div key={label} className="rt-kpi"><span>{label}</span><strong>{value}</strong></div>)}</div><div className="rt-section-head"><h3>Player opens · last 28 complete UTC days</h3><s-link href="/app/analytics">View analytics</s-link></div><EngagementTrend points={d.trend}/></s-section>
 {attention.length>0&&<s-section heading="Needs attention">{attention.length?<div className="rt-action-list">{attention.map(a=><a key={a.url} href={a.url}><span>{a.label}</span><strong>{a.n}</strong><span aria-hidden="true">›</span></a>)}</div>:<s-paragraph>No outstanding items in the available checks.</s-paragraph>}<s-link href="/app/reports">View reports and inbox</s-link></s-section>}
 <s-section><div className="rt-section-head"><h2>Recent videos</h2><s-link href="/app/videos">View library</s-link></div>{d.videos.length?<div className="rt-recent-grid">{d.recentVideos.map(v=><a key={v.id} className="rt-recent-video" href={"/app/videos/"+encodeURIComponent(v.handle)}><span className="rt-recent-poster">{v.cover?<img src={v.cover} alt="" loading="lazy"/>:<span>{v.platform} video</span>}</span><strong>{v.title}</strong><small>{v.published?"Published":"Draft"} · {v.products.length} products</small></a>)}</div>:<div className="rt-empty-inline"><p>No videos yet.</p><s-button commandFor="rt-add-videos" command="--show">Add your first video</s-button></div>}<div className="rt-inline-links"><s-link href="/app/additional">{d.hasWidget?"Manage widgets":"Create widget"}</s-link><s-link href="/app/coverage">Product video coverage</s-link></div></s-section></s-page>;
}
