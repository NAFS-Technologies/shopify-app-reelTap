import type {ActionFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {aiAvailability,boundedForm,identifyFrames} from "../reeltap/ai.server";
import {getVideo} from "../reeltap/shopify-content.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import {reserveUsage} from "../reeltap/quota.server";
import {suggestProducts} from "../reeltap/suggest.server";
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  try{
    if(!aiAvailability().vision)throw new Error("Vision processing is disabled.");
    await requireActivePlan(admin,session.shop);
    const f=await boundedForm(request,5*1024*1024),video=await getVideo(admin,String(f.get("handle")||"")),frames=f.getAll("frame").filter((v):v is File=>v instanceof File);
    if(f.get("rights")!=="yes"||video?.platform!=="shopify"||!frames.length||frames.length>6||frames.some(v=>v.size>700000||v.type!=="image/jpeg"))throw new Error("Choose authorized native-video frames.");
    await reserveUsage(admin,session.shop,"aiRequests");
    const description=await identifyFrames(frames);return {error:"",description,suggestions:await suggestProducts(admin,description)};
  }catch(e){return {error:e instanceof Error?e.message:"Frame analysis failed."};}
}
