import {RequestBodyTooLarge,boundedText,permitEvents} from "../reeltap/public-request.server";
import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {ingest} from "../reeltap/analytics.server";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type","Cache-Control":"no-store"};
export function loader({request}:LoaderFunctionArgs){return new Response(null,{status:request.method==="OPTIONS"?204:405,headers});}
export async function action({request}:ActionFunctionArgs){
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(request.method!=="POST")return new Response(null,{status:405,headers});
  if(!permitEvents())return new Response(null,{status:429,headers});
  try{
    const input=JSON.parse(await boundedText(request,4096));
    const status=await ingest(String(input.shop||""),String(input.key||""),input.event);
    return new Response(null,{status,headers});
  }catch(error){return new Response(null,{status:error instanceof RequestBodyTooLarge?413:400,headers});}
}
