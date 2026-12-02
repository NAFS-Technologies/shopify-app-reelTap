import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {ingest} from "../reeltap/analytics.server";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"content-type","Cache-Control":"no-store"};
export function loader({request}:LoaderFunctionArgs){return new Response(null,{status:request.method==="OPTIONS"?204:405,headers});}
export async function action({request}:ActionFunctionArgs){
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(request.method!=="POST")return new Response(null,{status:405,headers});
  try{
    if(Number(request.headers.get("content-length")||0)>4096)return new Response(null,{status:413,headers});
    const reader=request.body?.getReader();if(!reader)return new Response(null,{status:400,headers});
    const decoder=new TextDecoder();let size=0,body="";
    for(let part=await reader.read();!part.done;part=await reader.read()){
      size+=part.value.byteLength;
      if(size>4096){await reader.cancel();return new Response(null,{status:413,headers});}
      body+=decoder.decode(part.value,{stream:true});
    }
    body+=decoder.decode();
    const input=JSON.parse(body);
    const status=await ingest(String(input.shop||""),String(input.key||""),input.event);
    return new Response(null,{status,headers});
  }catch{return new Response(null,{status:400,headers});}
}
