import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Outlet, useLoaderData, useRouteError, useNavigation } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import {useEffect} from "react";
import {useAppBridge} from "@shopify/app-bridge-react";
import "../reeltap/admin.css";
import { AppProvider } from "@shopify/shopify-app-react-router/react";

import { authenticate } from "../shopify.server";
import {getPricing,enforcementEnabled} from "../reeltap/pricing.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const {admin,session}=await authenticate.admin(request);
  const enforced=enforcementEnabled();
  const pricing=enforced?await getPricing(admin,session.shop):null;

  // eslint-disable-next-line no-undef
  return { apiKey: process.env.SHOPIFY_API_KEY || "", enforced, pricing };
};

function AdminContent(){const navigation=useNavigation(),shopify=useAppBridge();useEffect(()=>{shopify.loading(navigation.state!=="idle");return()=>shopify.loading(false);},[navigation.state,shopify]);return <div className="rt-admin"><Outlet/></div>;}
export default function App() {
  const { apiKey,enforced,pricing } = useLoaderData<typeof loader>();

  return (
    <AppProvider apiKey={apiKey}>
      <s-app-nav>
        <s-link href="/app">Overview</s-link>
        <s-link href="/app/videos">Video library</s-link>
        <s-link href="/app/playlists">Playlists</s-link>
        <s-link href="/app/additional">Widgets</s-link>
        <s-link href="/app/campaigns">Campaigns</s-link>
        <s-link href="/app/creators">Creators &amp; UGC</s-link>
        <s-link href="/app/integrations">Integrations</s-link>
        <s-link href="/app/analytics">Analytics</s-link>
        <s-link href="/app/settings">Settings</s-link>
      </s-app-nav>
      {enforced&&pricing?.status!=="active"&&<s-banner tone={pricing?.status==="none"?"warning":"critical"}>{pricing?.status==="none"?"Choose a ReelTap plan to add and publish videos or run new imports.":"Subscription verification is unavailable. New paid operations are paused; existing storefront content is unchanged."} <s-link href="/app/settings">Plan and billing</s-link></s-banner>}
      <AdminContent />
    </AppProvider>
  );
}

// Shopify needs React Router to catch some thrown responses, so that their headers are included in the response.
export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
