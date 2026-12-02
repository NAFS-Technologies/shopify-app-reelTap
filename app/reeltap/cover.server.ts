import {randomUUID} from "node:crypto";
import db from "../db.server";
import {gql,type Admin} from "./shopify-content.server";
import {validStagedTarget} from "./ugc-upload-core.mjs";
type Target={url:string;resourceUrl:string;parameters:{name:string;value:string}[]};
export async function stageCover(admin:Admin,shop:string,size:number){
  if(!Number.isSafeInteger(size)||size<1||size>700000)throw new Error("Cover must be a JPEG under 700 KB.");
  const ticket=randomUUID();
  const r=await gql<{stagedUploadsCreate:{stagedTargets:Target[];userErrors:{message:string}[]}}>(admin,"mutation StageCover($input:[StagedUploadInput!]!){stagedUploadsCreate(input:$input){stagedTargets{url resourceUrl parameters{name value}} userErrors{message}}}",{input:[{filename:"reeltap-cover-"+ticket+".jpg",mimeType:"image/jpeg",fileSize:String(size),resource:"IMAGE",httpMethod:"POST"}]});
  const target=r.stagedUploadsCreate.stagedTargets[0];
  if(r.stagedUploadsCreate.userErrors.length||!target||!validStagedTarget(target.url)||!target.resourceUrl.startsWith("https://"))throw new Error("Shopify cover upload unavailable.");
  await db.reelUpload.create({data:{id:ticket,shop,kind:"cover",resourceUrl:target.resourceUrl,expiresAt:new Date(Date.now()+3600000)}});
  return {ticket,url:target.url,parameters:target.parameters};
}
export async function finishCover(admin:Admin,shop:string,ticket:string){
  const job=await db.reelUpload.findFirst({where:{id:ticket,shop,kind:"cover",expiresAt:{gt:new Date()}}});
  if(!job)throw new Error("Cover upload expired.");
  let id=job.fileId;
  if(!id){
    const lock=await db.reelUpload.updateMany({where:{id:ticket,shop,kind:"cover",state:"pending"},data:{state:"creating"}});
    if(!lock.count)throw new Error("Cover already submitted; check Shopify Files.");
    const r=await gql<{fileCreate:{files:{id:string;__typename:string}[];userErrors:{message:string}[]}}>(admin,"mutation CoverFile($files:[FileCreateInput!]!){fileCreate(files:$files){files{id __typename} userErrors{message}}}",{files:[{originalSource:job.resourceUrl,contentType:"IMAGE",alt:"ReelTap video cover"}]});
    const item=r.fileCreate.files[0];if(r.fileCreate.userErrors.length||item?.__typename!=="MediaImage")throw new Error("Cover registration failed.");
    id=item.id;await db.reelUpload.updateMany({where:{id:ticket,shop,kind:"cover"},data:{state:"submitted",fileId:id}});
  }
  const r=await gql<{node:{fileStatus?:string}|null}>(admin,"query CoverReady($id:ID!){node(id:$id){... on MediaImage{fileStatus}}}",{id});
  if(r.node?.fileStatus==="FAILED")throw new Error("Shopify could not process the cover.");
  const ready=r.node?.fileStatus==="READY";
  if(ready)await db.reelUpload.updateMany({where:{id:ticket,shop,kind:"cover"},data:{state:"done"}});
  return {id,ready};
}
