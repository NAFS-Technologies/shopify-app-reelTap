import type {ActionFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {recordPaid} from "../reeltap/analytics.server";
export async function action({request}:ActionFunctionArgs){
  const {shop,payload}=await authenticate.webhook(request);
  await recordPaid(shop,payload);
  return new Response(null,{status:200});
}
