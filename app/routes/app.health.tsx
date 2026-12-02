import type {LoaderFunctionArgs} from "react-router";
import {useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {listVideos,videoView,gql} from "../reeltap/shopify-content.server";
import {mediaByIds} from "../reeltap/library.server";
import db from "../db.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request),after=new URL(request.url).searchParams.get("after");
  const [page,sync]=await Promise.all([listVideos(admin,after,30),db.reelSyncState.findUnique({where:{shop:session.shop}})]);
  const videos=page.nodes.map(videoView),media=await mediaByIds(admin,videos.map(v=>v.fileId));
  const ids=[...new Set(videos.flatMap(v=>v.products))],valid=new Set<string>();
  for(let i=0;i<ids.length;i+=100){const r=await gql<{nodes:({id:string;__typename:string}|null)[]}>(admin,"query ReelTapHealthProducts($ids:[ID!]!){nodes(ids:$ids){id __typename}}",{ids:ids.slice(i,i+100)});for(const node of r.nodes)if(node?.__typename==="Product")valid.add(node.id);}
  return {sync:sync?{status:sync.status,lastRun:sync.lastRun?.toISOString()||null,nextRun:sync.nextRun.toISOString()}:null,pageInfo:page.pageInfo,after,items:videos.map(v=>({handle:v.handle,title:v.title,issues:[...(v.platform==="shopify"&&media.get(v.fileId)?.fileStatus!=="READY"?["Native file missing or not ready"]:[]),...(v.platform!=="shopify"&&!v.thumbnail&&!v.socialCover?["No current social cover; playback not verified"]:[]),...(!v.products.length?["No tagged products"]:[]),...(v.products.some(p=>!valid.has(p))?["Missing product reference"]:[])]}))};
}
export default function Health(){
  const {items,sync,pageInfo,after}=useLoaderData<typeof loader>();
  return <s-page heading="Content health"><s-section heading="Synchronization"><s-paragraph>{sync?"Last result: "+sync.status+" · "+(sync.lastRun?new Date(sync.lastRun).toLocaleString():"Not run yet"):"No scheduled sync run recorded."}</s-paragraph><s-link href="/app/integrations">Manage sources</s-link></s-section><s-section heading="Video checks"><s-paragraph>Checks native file readiness and product references. Social cover availability is not proof of video playback.</s-paragraph>{items.map(v=><s-box key={v.handle} padding="base" borderWidth="base"><s-stack gap="small"><s-link href={"/app/videos/"+v.handle}>{v.title}</s-link>{v.issues.length?v.issues.map(i=><s-text key={i}>{i}</s-text>):<s-badge tone="success">No issues in available checks</s-badge>}</s-stack></s-box>)}<s-stack direction="inline" gap="base">{after&&<s-button href="/app/health">First page</s-button>}{pageInfo.hasNextPage&&pageInfo.endCursor&&<s-button href={"/app/health?after="+encodeURIComponent(pageInfo.endCursor)}>Next page</s-button>}</s-stack></s-section></s-page>;
}
