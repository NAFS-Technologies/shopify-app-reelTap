import type {ActionFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import {reserveUsage} from "../reeltap/quota.server";
import {aiAvailability,boundedForm,transcribe,identifyFrame} from "../reeltap/ai.server";
import {getVideo} from "../reeltap/shopify-content.server";
import {suggestProducts} from "../reeltap/suggest.server";
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  try{
    const available=aiAvailability();if(!Object.values(available).some(Boolean))throw new Error("AI assistance is disabled.");
    await requireActivePlan(admin,session.shop);
    const f=await boundedForm(request,21*1024*1024),mode=String(f.get("mode")||""),file=f.get("file");
    if(f.get("rights")!=="yes"||!(file instanceof File))throw new Error("Choose an authorized file and approve provider processing.");
    const video=await getVideo(admin,String(f.get("handle")||""));
    if(!video||video.platform!=="shopify")throw new Error("AI assistance is limited to merchant-authorized Shopify videos.");
    if(mode==="vision"&&available.vision){
      await reserveUsage(admin,session.shop,"aiRequests");const description=await identifyFrame(file);
      return {error:"",description,suggestions:await suggestProducts(admin,description)};
    }
    if((mode==="transcript"&&available.transcript)||(mode==="captions"&&available.captions)){
      await reserveUsage(admin,session.shop,"aiRequests");return {error:"",...await transcribe(file,mode==="captions")};
    }
    throw new Error("AI operation is not configured.");
  }catch(e){return {error:e instanceof Error?e.message:"AI request failed."};}
}
