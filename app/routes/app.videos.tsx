import { useState } from "react";
import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import { listVideos, videoView } from "../reeltap/shopify-content.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin}=await authenticate.admin(request);
  const after=new URL(request.url).searchParams.get("after");
  const page=await listVideos(admin,after);
  return {videos:page.nodes.map(videoView),pageInfo:page.pageInfo,after};
}
export default function Videos(){
  const {videos,pageInfo,after}=useLoaderData<typeof loader>(),[filter,setFilter]=useState(""),[state,setState]=useState("all");
  const shown=videos.filter(v=>(v.title+" "+v.platform+" "+v.playlist).toLowerCase().includes(filter.toLowerCase())&&(state==="all"||(state==="published"?v.published:!v.published)));
  return <s-page heading="Video library">
    <s-button slot="primary-action" variant="primary" href="/app/import">Add videos</s-button>
    <s-section>
      <s-stack direction="block" gap="base">
        <s-text-field label="Search this page" value={filter} onInput={e=>setFilter(e.currentTarget.value)}/>
        <s-stack direction="inline" gap="base">
          {["all","published","draft"].map(value=><s-button key={value} variant={state===value?"primary":"secondary"} onClick={()=>setState(value)}>{value==="all"?"All":value==="published"?"Published":"Drafts"}</s-button>)}
        </s-stack>
        {shown.length?<s-table>
          <s-table-header-row><s-table-header>Video</s-table-header><s-table-header>Source</s-table-header><s-table-header>Status</s-table-header><s-table-header>Products</s-table-header><s-table-header>Label</s-table-header></s-table-header-row>
          <s-table-body>{shown.map(v=><s-table-row key={v.id}><s-table-cell><s-link href={"/app/videos/"+encodeURIComponent(v.handle)}>{v.title}</s-link></s-table-cell><s-table-cell>{v.platform}</s-table-cell><s-table-cell><s-badge tone={v.published?"success":"neutral"}>{v.published?"Published":"Draft"}</s-badge></s-table-cell><s-table-cell>{v.products.length}</s-table-cell><s-table-cell>{v.playlist||"—"}</s-table-cell></s-table-row>)}</s-table-body>
        </s-table>:<s-paragraph>No matching videos. Add a video or adjust your filters.</s-paragraph>}
        <s-stack direction="inline" gap="base">{after&&<s-button href="/app/videos">First page</s-button>}{pageInfo.hasNextPage&&pageInfo.endCursor&&<s-button href={"/app/videos?after="+encodeURIComponent(pageInfo.endCursor)}>Next page</s-button>}</s-stack>
      </s-stack>
    </s-section>
  </s-page>;
}
