import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";
import { listVideos, videoView } from "../reeltap/shopify-content.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin}=await authenticate.admin(request);
  const page=await listVideos(admin);
  return {videos:page.nodes.map(videoView),more:page.pageInfo.hasNextPage};
}
export default function Overview(){
  const {videos,more}=useLoaderData<typeof loader>();
  const published=videos.filter(v=>v.published).length;
  return <s-page heading="ReelTap">
    <s-button slot="primary-action" variant="primary" href="/app/import">Add videos</s-button>
    <s-section heading="Watch. Tap. Shop.">
      <s-paragraph>Turn your videos into a shopping experience without a separate video hosting service.</s-paragraph>
      <s-stack direction="inline" gap="base">
        <s-button href="/app/videos" variant="primary">Manage videos</s-button>
        <s-button href="/app/additional">Set up storefront</s-button>
      </s-stack>
    </s-section>
    <s-section heading={more?"Latest library entries (first 50)":"Video library"}>
      <s-stack direction="inline" gap="large">
        <s-box padding="base" borderWidth="base" borderRadius="base"><s-heading>{videos.length} videos</s-heading></s-box>
        <s-box padding="base" borderWidth="base" borderRadius="base"><s-heading>{published} published</s-heading></s-box>
        <s-box padding="base" borderWidth="base" borderRadius="base"><s-heading>{videos.length-published} drafts</s-heading></s-box>
      </s-stack>
    </s-section>
    <s-section heading="Get started">
      <s-ordered-list>
        <s-list-item>Import a public Reel, TikTok video, or a video from Shopify Files.</s-list-item>
        <s-list-item>Tag products and publish a video.</s-list-item>
        <s-list-item>Add a ReelTap app block in the theme editor.</s-list-item>
      </s-ordered-list>
    </s-section>
  </s-page>;
}
