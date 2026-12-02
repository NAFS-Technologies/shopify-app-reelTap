import {permitIntake,sameAppOrigin,boundedText} from "../reeltap/public-request.server";
import type {ActionFunctionArgs} from "react-router";
import {beginCustomerUpload,finishCustomerUpload} from "../reeltap/ugc-upload.server";
export async function action({request,params}:ActionFunctionArgs){
  const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
  try{
    if(request.method!=="POST"||!sameAppOrigin(request)||!request.headers.get("content-type")?.startsWith("application/json"))return Response.json({error:"Invalid request."},{status:403,headers});
    const token=params.token||"";
    if(!permitIntake(token))return Response.json({error:"Submission temporarily unavailable."},{status:429,headers});
    const data=JSON.parse(await boundedText(request,8192));
    if(data.intent==="begin")return Response.json(await beginCustomerUpload(token,{name:String(data.name||""),mime:String(data.mime||""),size:Number(data.size),creator:String(data.creator||""),rights:data.rights===true}),{headers});
    if(data.intent==="finish")return Response.json(await finishCustomerUpload(token,String(data.submission||"")),{headers});
    return Response.json({error:"Unknown operation."},{status:400,headers});
  }catch{return Response.json({error:"Upload unavailable or failed. Check the file and try again, or contact the store."},{status:400,headers});}
}
