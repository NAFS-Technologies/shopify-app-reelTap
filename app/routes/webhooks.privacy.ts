import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import {disconnectTikTok} from "../reeltap/tiktok.server";
import {removeShopData,redactOrders} from "../reeltap/analytics.server";
export async function action({request}:ActionFunctionArgs){
  const {shop,topic,payload}=await authenticate.webhook(request);
  if(topic==="SHOP_REDACT"){await disconnectTikTok(shop);await removeShopData(shop);}
  if(topic==="CUSTOMERS_REDACT"&&Array.isArray(payload.orders_to_redact))await redactOrders(shop,payload.orders_to_redact);
  // No buyer profiles, contact details, client IDs or raw order IDs are persisted.
  // Data requests can be investigated against the hashed order references by authorized staff.
  return new Response(null,{status:200});
}
