import type {ActionFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {disconnectTikTok} from "../reeltap/tiktok.server";
import {removeShopData} from "../reeltap/analytics.server";
export async function action({request}:ActionFunctionArgs){
  const {shop}=await authenticate.webhook(request);
  await disconnectTikTok(shop);
  await removeShopData(shop);
  return new Response(null,{status:200});
}
