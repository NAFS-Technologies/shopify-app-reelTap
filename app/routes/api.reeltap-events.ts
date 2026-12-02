import {permitEvents,boundedText} from "../reeltap/public-request.server";
import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {ingest} from "../reeltap/analytics.server";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type","Cache-Control":"no-store"};
export function loader({request}:LoaderFunctionArgs){return new Response(null,{status:request.method==="OPTIONS"?204:405,headers});}
export async function action({request}:ActionFunctionArgs){
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(request.method!=="POST")return new Response(null,{status:405,headers});
  if(!permitEvents())return new Response(null,{status:429,headers});
  try{
    if(Number(request.headers.get("content-length")||0)>4096)return new Response(null,{status:413,headers});
    const input=JSON.parse(await boundedText(request,4096));
    const status=await ingest(String(input.shop||""),String(input.key||""),input.event);
    return new Response(null,{status,headers});
  }catch{return new Response(null,{status:400,headers});}
}
