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
export class RequestBodyTooLarge extends Error {}

export async function boundedText(request: Request, limit: number) {
  const declared = request.headers.get("content-length");
  if (declared !== null && !/^\d+$/.test(declared)) throw new Error("Invalid content length.");
  if (declared !== null && Number(declared) > limit) throw new RequestBodyTooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let result = "";
  try {
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      size += part.value.byteLength;
      if (size > limit) throw new RequestBodyTooLarge();
      result += decoder.decode(part.value, { stream: true });
    }
    return result + decoder.decode();
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}
