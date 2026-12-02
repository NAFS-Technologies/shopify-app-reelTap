import type {ActionFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {getVideo} from "../reeltap/shopify-content.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import {reserveUsage} from "../reeltap/quota.server";
import {stageCover,finishCover} from "../reeltap/cover.server";
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request),f=await request.formData();
  try{
    await requireActivePlan(admin,session.shop);
    if((await getVideo(admin,String(f.get("handle")||"")))?.platform!=="shopify")throw new Error("Choose a native video.");
    if(f.get("intent")==="begin"){await reserveUsage(admin,session.shop,"imports");return await stageCover(admin,session.shop,Number(f.get("size")));}
    if(f.get("intent")==="finish")return await finishCover(admin,session.shop,String(f.get("ticket")||""));
    throw new Error("Unknown operation.");
  }catch(e){return Response.json({error:e instanceof Error?e.message:"Cover upload failed."},{status:400});}
}
