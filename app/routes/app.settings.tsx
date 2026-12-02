import type {LoaderFunctionArgs} from "react-router";
import {useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {getPricing,enforcementEnabled} from "../reeltap/pricing.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  return {pricing:await getPricing(admin,session.shop,true),enforced:enforcementEnabled()};
}
export default function Settings(){
  const {pricing,enforced}=useLoaderData<typeof loader>();
  return <s-page heading="Settings">
    <s-section heading="Plan and billing">
      <s-paragraph>ReelTap uses Shopify-hosted App Pricing. No card details or payment data are handled by ReelTap.</s-paragraph>
      <s-paragraph>{enforced?"Subscription enforcement is enabled for new paid operations.":"Subscription enforcement is disabled."}</s-paragraph>
      {pricing.status==="active"&&pricing.subscription&&<s-box padding="base" borderWidth="base" borderRadius="base"><s-badge tone="success">Active subscription</s-badge><s-paragraph>{pricing.subscription.items.map(i=>i.description||i.handle||"Plan").join(", ")}</s-paragraph><s-text>{pricing.subscription.billingPeriod==="ANNUAL"?"Annual":"Monthly"} billing{pricing.subscription.cancelAtEndOfCycle?" · Cancels at end of cycle":""}</s-text></s-box>}
      {pricing.status==="none"&&<s-banner tone="info">No active pricing subscription is currently reported.</s-banner>}
      {(pricing.status==="unavailable"||pricing.status==="unconfigured")&&<s-banner tone="warning">Subscription status unavailable. Check Partner API access. This does not mean the subscription has been cancelled.</s-banner>}
      {pricing.url?<s-link href={pricing.url} target="_blank">View or change plan in Shopify</s-link>:<s-banner tone="info">Development mode: pricing plans have not been enabled. Configure plans in the Partner Dashboard first.</s-banner>}
    </s-section>
    <s-section heading="Privacy and data">
      <s-paragraph>Video event IDs and order references are hashed. Event and order attribution records are retained for up to 90 days when maintenance is configured. Original videos remain in Shopify or the social provider.</s-paragraph>
      <s-stack direction="inline" gap="base"><s-link href="/app/analytics">Manage tracking</s-link><s-link href="/app/privacy">Privacy request inbox</s-link></s-stack>
    </s-section>
    <s-section heading="Content health"><s-link href="/app/health">Check video files, product references and sync status</s-link></s-section>
    <s-section heading="Storefront"><s-link href="/app/additional">Manage widget placement</s-link></s-section>
  </s-page>;
}
