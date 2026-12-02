import type {LoaderFunctionArgs} from "react-router";
import {useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {gql} from "../reeltap/shopify-content.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin}=await authenticate.admin(request);
  const data=await gql<{shop:{myshopifyDomain:string};currentAppInstallation:{app:{handle:string}}}>(admin,"query ReelTapSettings{shop{myshopifyDomain} currentAppInstallation{app{handle}}}");
  const store=data.shop.myshopifyDomain.replace(/\.myshopify\.com$/,""),handle=data.currentAppInstallation.app.handle;
  const enabled=process.env.REELTAP_PRICING_ENABLED==="true"&&Boolean(handle);
  return {pricing:enabled?"https://admin.shopify.com/store/"+encodeURIComponent(store)+"/charges/"+encodeURIComponent(handle)+"/pricing_plans":null};
}
export default function Settings(){
  const {pricing}=useLoaderData<typeof loader>();
  return <s-page heading="Settings">
    <s-section heading="Plan and billing">
      <s-paragraph>ReelTap uses Shopify-hosted App Pricing. No card details or payment data are handled by ReelTap.</s-paragraph>
      {pricing?<s-link href={pricing} target="_blank">View or change plan in Shopify</s-link>:<s-banner tone="info">Development mode: pricing plans have not been enabled. Configure plans in the Partner Dashboard first.</s-banner>}
    </s-section>
    <s-section heading="Privacy and data">
      <s-paragraph>Video event IDs and order references are hashed. Event and order attribution records are retained for up to 90 days when maintenance is configured. Original videos remain in Shopify or the social provider.</s-paragraph>
      <s-link href="/app/analytics">Manage tracking</s-link>
    </s-section>
    <s-section heading="Storefront"><s-link href="/app/additional">Manage widget placement</s-link></s-section>
  </s-page>;
}
