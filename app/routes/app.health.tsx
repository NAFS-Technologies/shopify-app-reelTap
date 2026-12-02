import {checkSocialVideo,socialHealthEnabled} from "../reeltap/social-health.server";
import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {useFetcher,useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {listVideos,videoView,gql,runProductIndexBatch} from "../reeltap/shopify-content.server";
import {mediaByIds} from "../reeltap/library.server";
import db from "../db.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request),after=new URL(request.url).searchParams.get("after");
  const [page,sync]=await Promise.all([listVideos(admin,after,30),db.reelSyncState.findUnique({where:{shop:session.shop}})]);
  const videos=page.nodes.map(videoView),media=await mediaByIds(admin,videos.map(v=>v.fileId));
  const ids=[...new Set(videos.flatMap(v=>v.products))],valid=new Set<string>();
  for(let i=0;i<ids.length;i+=100){const r=await gql<{nodes:({id:string;__typename:string}|null)[]}>(admin,"query ReelTapHealthProducts($ids:[ID!]!){nodes(ids:$ids){id __typename}}",{ids:ids.slice(i,i+100)});for(const node of r.nodes)if(node?.__typename==="Product")valid.add(node.id);}
  return {socialEnabled:socialHealthEnabled(),sync:sync?{status:sync.status,lastRun:sync.lastRun?.toISOString()||null,nextRun:sync.nextRun.toISOString()}:null,pageInfo:page.pageInfo,after,items:videos.map(v=>({handle:v.handle,title:v.title,platform:v.platform,healthStatus:v.healthStatus,healthCheckedAt:v.healthCheckedAt,issues:[...(v.platform==="shopify"&&media.get(v.fileId)?.fileStatus!=="READY"?["Native file missing or not ready"]:[]),...(v.platform!=="shopify"&&!v.thumbnail&&!v.socialCover?["No current social cover; playback not verified"]:[]),...(!v.products.length?["No tagged products"]:[]),...(v.products.some(p=>!valid.has(p))?["Missing product reference"]:[])]}))};
}
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request),form=await request.formData();
  try{if(form.get("intent")==="index"){const state=await db.reelSyncState.upsert({where:{shop:session.shop},create:{shop:session.shop},update:{}});const result=await runProductIndexBatch(admin,state.indexCursor);await db.reelSyncState.updateMany({where:{shop:session.shop},data:{indexCursor:result.cursor}});return {error:false,message:result.indexed+" videos indexed. "+(result.cursor?"Run the next batch to continue.":"Reached the end of the library.")};}const status=await checkSocialVideo(admin,String(form.get("handle")||""));return {error:false,message:"Provider diagnostic: "+status+". Actual playback can differ."};}
  catch(e){return {error:true,message:e instanceof Error?e.message:"Diagnostic failed."};}
}
export default function Health(){
  const {items,sync,pageInfo,after,socialEnabled}=useLoaderData<typeof loader>(),f=useFetcher<typeof action>();
  return <s-page heading="Content health"><s-section heading="Synchronization"><s-paragraph>{sync?"Last result: "+sync.status+" · "+(sync.lastRun?new Date(sync.lastRun).toLocaleString():"Not run yet"):"No scheduled sync run recorded."}</s-paragraph><s-link href="/app/integrations">Manage sources</s-link></s-section><s-section heading="Product video index"><s-paragraph>Product-page placements use a Shopify-owned reference index. Rebuild ten videos per batch, or let the scheduler continue in the background.</s-paragraph><s-button disabled={f.state!=="idle"} onClick={()=>f.submit({intent:"index"},{method:"POST"})}>Rebuild next batch</s-button></s-section><s-section heading="Video checks">{f.data&&<s-banner tone={f.data.error?"critical":"success"}>{f.data.message}</s-banner>}<s-paragraph>Checks native file readiness and product references. Social provider diagnostics use official embed endpoints. Results are cached for 24 hours and never automatically unpublish a video.</s-paragraph>{items.map(v=><s-box key={v.handle} padding="base" borderWidth="base"><s-stack gap="small"><s-link href={"/app/videos/"+v.handle}>{v.title}</s-link>{v.platform!=="shopify"&&<><s-text>{v.healthStatus||"Not checked"}{v.healthCheckedAt?" · "+new Date(v.healthCheckedAt).toLocaleString():""}</s-text>{socialEnabled&&<s-button disabled={f.state!=="idle"} onClick={()=>f.submit({handle:v.handle},{method:"POST"})}>Check embed</s-button>}</>}{v.issues.length?v.issues.map(i=><s-text key={i}>{i}</s-text>):<s-badge tone="success">No issues in available checks</s-badge>}</s-stack></s-box>)}<s-stack direction="inline" gap="base">{after&&<s-button href="/app/health">First page</s-button>}{pageInfo.hasNextPage&&pageInfo.endCursor&&<s-button href={"/app/health?after="+encodeURIComponent(pageInfo.endCursor)}>Next page</s-button>}</s-stack></s-section></s-page>;
}
