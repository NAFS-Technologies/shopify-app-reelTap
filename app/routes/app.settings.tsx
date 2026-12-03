
import type {LoaderFunctionArgs} from "react-router";
import {useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {usageReport} from "../reeltap/quota.server";
import {getPricing,enforcementEnabled} from "../reeltap/pricing.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  return {pricing:await getPricing(admin,session.shop,true),enforced:enforcementEnabled(),usage:await usageReport(admin,session.shop)};
}
export default function Settings(){
  const {pricing,enforced,usage}=useLoaderData<typeof loader>();
  return <s-page heading="Settings">
    <s-section heading="Your app"><div className="rt-settings-list">{[["Connected accounts","Import from social accounts","/app/integrations"],["Privacy & tracking","Manage customer data requests","/app/privacy"],["Storefront widgets","Manage video placements","/app/additional"],["Setup & support","Find help and setup guidance","/app/help"],["Guided setup","Review storefront setup","/app/onboarding"],["System status","Review synchronization and diagnostics","/app/health"]].map(([title,description,href])=><a key={href} href={href}><span><strong>{title}</strong><small>{description}</small></span><span aria-hidden="true">›</span></a>)}</div></s-section><s-section heading="Plan and billing">
      <s-paragraph>Manage your subscription securely through Shopify.</s-paragraph>
      <s-paragraph>{enforced?"Subscription enforcement is enabled for new paid operations.":"Subscription enforcement is disabled."}</s-paragraph>
      {pricing.status==="active"&&pricing.subscription&&<s-box padding="base" borderWidth="base" borderRadius="base"><s-badge tone="success">Active subscription</s-badge><s-paragraph>{pricing.subscription.items.map(i=>i.description||i.handle||"Plan").join(", ")}</s-paragraph><s-text>{pricing.subscription.billingPeriod==="ANNUAL"?"Annual":"Monthly"} billing{pricing.subscription.cancelAtEndOfCycle?" · Cancels at end of cycle":""}</s-text></s-box>}
      {pricing.status==="none"&&<s-banner tone="info">No active pricing subscription is currently reported.</s-banner>}
      {(pricing.status==="unavailable"||pricing.status==="unconfigured")&&<s-banner tone="warning">Subscription status unavailable. Check Partner API access. This does not mean the subscription has been cancelled.</s-banner>}
      {pricing.url?<s-link href={pricing.url} target="_blank">View or change plan in Shopify</s-link>:<s-banner tone="info">Development mode: pricing plans have not been enabled. Configure plans in the Partner Dashboard first.</s-banner>}
    </s-section>
    <s-section heading="Usage"><details className="rt-disclosure"><summary>Monthly allowance</summary><s-paragraph>UTC calendar month {usage.month}. Limits count reserved attempts, not successful imports, and are separate from Shopify billing.</s-paragraph>{!usage.configured?<s-paragraph>Plan usage limits have not been configured.</s-paragraph>:!usage.available?<s-banner tone="warning">Usage allowance cannot be verified.</s-banner>:<s-table><s-table-header-row><s-table-header>Operation</s-table-header><s-table-header>Used</s-table-header><s-table-header>Limit</s-table-header></s-table-header-row><s-table-body>{usage.rows.map(r=><s-table-row key={r.kind}><s-table-cell>{r.kind}</s-table-cell><s-table-cell>{r.used}</s-table-cell><s-table-cell>{r.limit===null?"Unlimited":r.limit}</s-table-cell></s-table-row>)}</s-table-body></s-table>}</details></s-section>
    <s-section heading="Privacy and data">
      <s-paragraph>Video event IDs and order references are hashed. Event and order attribution records are retained for up to 90 days when maintenance is configured. Original videos remain in Shopify or the social provider.</s-paragraph>
      <s-stack direction="inline" gap="base"><s-link href="/app/analytics">Manage tracking</s-link><s-link href="/app/privacy">Privacy request inbox</s-link></s-stack>
    </s-section>

  </s-page>;
}
