import type {ActionFunctionArgs} from "react-router";
import {beginCustomerUpload,finishCustomerUpload} from "../reeltap/ugc-upload.server";
export async function action({request,params}:ActionFunctionArgs){
  const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
  try{
    if(request.method!=="POST"||request.headers.get("origin")!==new URL(process.env.SHOPIFY_APP_URL||request.url).origin||!request.headers.get("content-type")?.startsWith("application/json"))return Response.json({error:"Invalid request."},{status:403,headers});
    const reader=request.body?.getReader();if(!reader)throw new Error("Missing request.");
    const decoder=new TextDecoder();let size=0,body="";
    for(let part=await reader.read();!part.done;part=await reader.read()){
      size+=part.value.byteLength;
      if(size>8192){
        await reader.cancel();
        throw new Error("Too large");
      }
      body+=decoder.decode(part.value,{stream:true});
    }
    body+=decoder.decode();
    const data=JSON.parse(body),token=params.token||"";
    if(data.intent==="begin")return Response.json(await beginCustomerUpload(token,{name:String(data.name||""),mime:String(data.mime||""),size:Number(data.size),creator:String(data.creator||""),rights:data.rights===true}),{headers});
    if(data.intent==="finish")return Response.json(await finishCustomerUpload(token,String(data.submission||"")),{headers});
    return Response.json({error:"Unknown operation."},{status:400,headers});
  }catch{return Response.json({error:"Upload unavailable or failed. Check the file and try again, or contact the store."},{status:400,headers});}
}
