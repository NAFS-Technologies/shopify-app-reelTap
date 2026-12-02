import {createHash} from "node:crypto";
import {createLimiter,validPublicToken} from "./rate.mjs";
const intakeLimit=createLimiter(30,60000,5000),globalIntake=createLimiter(300,60000,1);
const globalEvents=createLimiter(12000,60000,1);
export function permitIntake(token:string){
  if(!validPublicToken(token)||!globalIntake("global"))return false;
  return intakeLimit(createHash("sha256").update(token).digest("hex"));
}
export function permitEvents(){return globalEvents("global");}
export function sameAppOrigin(request:Request){
  try{
    const app=new URL(process.env.SHOPIFY_APP_URL||"");
    return app.protocol==="https:"&&request.headers.get("origin")===app.origin;
  }catch{return false;}
}
export async function boundedText(request:Request,limit:number){
  const declared=request.headers.get("content-length");
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>limit))throw new Error("Request too large.");
  const reader=request.body?.getReader();if(!reader)throw new Error("Missing body.");
  const decoder=new TextDecoder("utf-8",{fatal:true});let size=0,result="";
  try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>limit)throw new Error("Request too large.");result+=decoder.decode(part.value,{stream:true});}return result+decoder.decode();}
  catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
}
