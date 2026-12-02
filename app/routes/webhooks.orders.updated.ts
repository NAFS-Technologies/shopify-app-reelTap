import type {ActionFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {reconcileOrder} from "../reeltap/analytics.server";
export async function action({request}:ActionFunctionArgs){
  const {shop,payload}=await authenticate.webhook(request);
  await reconcileOrder(shop,payload);
  return new Response(null,{status:200});
}
