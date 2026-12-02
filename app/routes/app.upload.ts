import {reserveUsage} from "../reeltap/quota.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { beginUpload,finishUpload,checkUpload } from "../reeltap/upload.server";
export async function action({request}:ActionFunctionArgs){
  const {admin,session}=await authenticate.admin(request);
  const form=await request.formData(), v=(key:string)=>String(form.get(key)||"");
  try{
    if(v("intent")==="begin"){await requireActivePlan(admin,session.shop);await reserveUsage(admin,session.shop,"imports");}
    if(v("intent")==="begin")return Response.json(await beginUpload(admin,session.shop,v("name"),v("mime"),Number(v("size"))));
    if(v("intent")==="finish")return Response.json(await finishUpload(admin,session.shop,v("ticket"),v("title")));
    if(v("intent")==="status")return Response.json(await checkUpload(admin,session.shop,v("ticket"),v("title")));
    return Response.json({error:"Unknown upload action."},{status:400});
  }catch(error){return Response.json({error:error instanceof Error?error.message:"Upload failed."},{status:400});}
}
