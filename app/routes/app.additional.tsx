import type {LoaderFunctionArgs} from "react-router";
import {useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
export async function loader({request}:LoaderFunctionArgs){
  const {session}=await authenticate.admin(request);
  const key=process.env.SHOPIFY_API_KEY;
  return {editor:key?"https://"+session.shop+"/admin/themes/current/editor?template=index&addAppBlockId="+encodeURIComponent(key+"/watch-shop")+"&target=newAppsSection":null};
}
export default function Widgets(){
  const {editor}=useLoaderData<typeof loader>();
  return <s-page heading="Storefront widgets">
    <s-section heading="Publish ReelTap to your theme">
      {editor&&<s-button variant="primary" href={editor} target="_blank">Add Watch &amp; Shop to home page</s-button>}
      <s-ordered-list>
        <s-list-item>Publish at least one tagged video in Video library.</s-list-item>
        <s-list-item>Open Online Store → Themes → Customize.</s-list-item>
        <s-list-item>Add the ReelTap Watch &amp; Shop app block to a supported section.</s-list-item>
        <s-list-item>Choose carousel, gallery, stories, floating, banner or Watch & Shop page. Enter a curated playlist handle or collection label, or show videos tagged to the current product.</s-list-item>
        <s-list-item>Preview mobile and desktop, then save your theme.</s-list-item>
      </s-ordered-list>
      <s-link href="/app/playlists">Manage curated playlists</s-link>
    </s-section>
    <s-section heading="Standalone Watch & Shop page"><s-paragraph>Create a Shopify page named Watch &amp; Shop, assign an Online Store 2.0 page template, and add the ReelTap app block with Watch &amp; Shop page layout. Link the page in your navigation. The app does not rewrite your theme or publish pages without your approval.</s-paragraph></s-section>
    <s-section heading="Playback"><s-paragraph>Shopify-hosted content uses the native player. Social embeds load only after the shopper chooses to load the provider. Product links and cart actions remain available inside the player.</s-paragraph></s-section>
  </s-page>;
}
