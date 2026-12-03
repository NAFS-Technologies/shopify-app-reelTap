import WorkspaceNav from "../reeltap/WorkspaceNav";
import type {LoaderFunctionArgs} from "react-router";
import {useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {gql,smartLibrary} from "../reeltap/shopify-content.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin}=await authenticate.admin(request),after=new URL(request.url).searchParams.get("after");
  const page=await gql<{products:{nodes:{id:string;title:string;featuredImage?:{url:string}|null}[];pageInfo:{hasNextPage:boolean;endCursor:string|null}}}>(admin,"query CoverageProducts($after:String){products(first:30,after:$after,query:\"status:active\"){nodes{id title featuredImage{url}} pageInfo{hasNextPage endCursor}}}",{after});
  const videos=await smartLibrary(admin).catch(()=>null);
  const coverage=new Map<string,number>();
  if(videos)for(const v of videos)if(v.published)for(const p of new Set(v.products))coverage.set(p,(coverage.get(p)||0)+1);
  return {after,pageInfo:page.products.pageInfo,complete:videos!==null,rows:page.products.nodes.map(p=>({...p,count:videos?coverage.get(p.id)||0:null}))};
}
export default function Coverage(){
  const {after,pageInfo,complete,rows}=useLoaderData<typeof loader>();
  return <s-page heading="Product video coverage"><WorkspaceNav area="settings"/><s-link slot="breadcrumb-actions" href="/app/health">Content health</s-link><s-section heading="Active catalog products">{!complete&&<s-banner tone="warning">Coverage cannot be verified because the library scan failed or exceeded 2,000 records. No missing-video claims are made.</s-banner>}<s-table><s-table-header-row><s-table-header>Product</s-table-header><s-table-header>Published videos</s-table-header></s-table-header-row><s-table-body>{rows.map(p=><s-table-row key={p.id}><s-table-cell>{p.title}</s-table-cell><s-table-cell>{p.count===null?"Unknown":p.count===0?<s-badge tone="warning">Needs video</s-badge>:p.count}</s-table-cell></s-table-row>)}</s-table-body></s-table><s-stack direction="inline" gap="base">{after&&<s-button href="/app/coverage">First page</s-button>}{pageInfo.hasNextPage&&pageInfo.endCursor&&<s-button href={"/app/coverage?after="+encodeURIComponent(pageInfo.endCursor)}>Next page</s-button>}<s-button href="/app/import">Add videos</s-button></s-stack></s-section></s-page>;
}
