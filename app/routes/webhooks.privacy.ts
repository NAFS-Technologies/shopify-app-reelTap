import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import {disconnectTikTok} from "../reeltap/tiktok.server";
import {queueDataRequest} from "../reeltap/privacy.server";
import {removeShopData,redactOrders} from "../reeltap/analytics.server";
export async function action({request}:ActionFunctionArgs){
  const {shop,topic,payload}=await authenticate.webhook(request);
  if(topic==="SHOP_REDACT"){await disconnectTikTok(shop);await removeShopData(shop);}
  if(topic==="CUSTOMERS_REDACT"&&Array.isArray(payload.orders_to_redact))await redactOrders(shop,payload.orders_to_redact);
  if(topic==="CUSTOMERS_DATA_REQUEST")await queueDataRequest(shop,payload);
  return new Response(null,{status:200});
}
