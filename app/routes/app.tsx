import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Outlet, useLoaderData, useRouteError, useNavigation, useNavigate } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import {useEffect,type MouseEvent} from "react";
import {useAppBridge} from "@shopify/app-bridge-react";
import "../reeltap/admin.css";
import "../reeltap/creative.css";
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

function AdminContent() {
  const navigation=useNavigation(),navigate=useNavigate(),shopify=useAppBridge();
  useEffect(()=>{shopify.loading(navigation.state!=="idle");return()=>shopify.loading(false);},[navigation.state,shopify]);

  function followAdminLink(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.nativeEvent.composedPath().find(node =>
      node instanceof Element && node.matches("a[href], s-link[href], s-button[href]"),
    ) as Element | undefined;
    if (!link || link.hasAttribute("download")) return;
    const target = link.getAttribute("target");
    if (target && target !== "_self") return;
    const url = new URL(link.getAttribute("href")!, window.location.href);
    if (url.origin !== window.location.origin || (url.pathname !== "/app" && !url.pathname.startsWith("/app/"))) return;

    // Keep App Bridge active so it can authorize React Router's loader requests.
    event.preventDefault();
    void navigate(url.pathname + url.search + url.hash);
  }

  return <div className="rt-admin" onClickCapture={followAdminLink}><Outlet/></div>;
}
export default function App() {
  const { apiKey,enforced,pricing } = useLoaderData<typeof loader>();

  return (
    <AppProvider apiKey={apiKey}>
      <s-app-nav>
        <s-link href="/app">Overview</s-link>
        <s-link href="/app/videos">Videos</s-link>
        <s-link href="/app/additional">Widgets</s-link>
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
