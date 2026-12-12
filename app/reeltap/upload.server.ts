import { randomUUID } from "node:crypto";
import db from "../db.server";
import { gql, importFile, type Admin } from "./shopify-content.server";
type Target={url:string;resourceUrl:string;parameters:{name:string;value:string}[]};
type FileNode={id:string;fileStatus:string;__typename:string};
const maxBytes=250*1024*1024;
export async function beginUpload(admin:Admin,shop:string,name:string,mime:string,size:number){
  if(!["video/mp4","video/quicktime","video/webm"].includes(mime)||!Number.isSafeInteger(size)||size<1||size>maxBytes||name.length>180||!name.trim())throw new Error("Choose an MP4, MOV or WebM video up to 250 MB.");
  const result=await gql<{stagedUploadsCreate:{stagedTargets:Target[];userErrors:{message:string}[]}}>(admin,
    "mutation StageVideo($input:[StagedUploadInput!]!){stagedUploadsCreate(input:$input){stagedTargets{url resourceUrl parameters{name value}} userErrors{message}}}",
    {input:[{filename:name,mimeType:mime,fileSize:String(size),resource:"VIDEO",httpMethod:"POST"}]});
  const {stagedTargets, userErrors}=result.stagedUploadsCreate;
  if(userErrors.length)throw new Error(userErrors[0].message);
  const target=stagedTargets[0];
  if(!target?.url?.startsWith("https://")||!target.resourceUrl?.startsWith("https://"))throw new Error("Shopify could not prepare the video upload.");
  const ticket=randomUUID();
  await db.reelUpload.create({data:{id:ticket,shop,resourceUrl:target.resourceUrl,expiresAt:new Date(Date.now()+3600000)}});
  return {ticket,url:target.url,parameters:target.parameters};
}
export async function finishUpload(admin:Admin,shop:string,ticket:string,title:string){
  const job=await db.reelUpload.findFirst({where:{id:ticket,shop,kind:"video"}});
  if(!job||job.expiresAt<new Date())throw new Error("Upload session expired. Start again.");
  if(job.fileId)return {fileId:job.fileId};
  const claim=await db.reelUpload.updateMany({where:{id:ticket,shop,kind:"video",state:"pending"},data:{state:"creating"}});
  if(!claim.count)throw new Error("Upload already submitted. Check Shopify Files before retrying.");
  try{
    const r=await gql<{fileCreate:{files:FileNode[];userErrors:{message:string}[]}}>(admin,
      "mutation CreateVideo($files:[FileCreateInput!]!){fileCreate(files:$files){files{id fileStatus __typename} userErrors{message}}}",
      {files:[{originalSource:job.resourceUrl,contentType:"VIDEO",alt:title.slice(0,120)}]});
    const node=r.fileCreate.files[0];
    if(r.fileCreate.userErrors.length||node?.__typename!=="Video")throw new Error("Shopify could not create the video. Check the file format and Files.");
    await db.reelUpload.update({where:{id:ticket},data:{fileId:node.id,state:"submitted"}});
    return {fileId:node.id};
  }catch(error){await db.reelUpload.updateMany({where:{id:ticket,shop},data:{state:"failed"}});throw error;}
}
export async function checkUpload(admin:Admin,shop:string,ticket:string,title:string){
  const job=await db.reelUpload.findFirst({where:{id:ticket,shop,kind:"video"}});
  if(!job?.fileId||job.expiresAt<new Date())throw new Error("Upload not found. Check Shopify Files.");
  const r=await gql<{node:FileNode|null}>(admin,"query UploadStatus($id:ID!){node(id:$id){__typename ... on Video{id fileStatus}}}",{id:job.fileId});
  if(r.node?.__typename!=="Video"||r.node.fileStatus==="FAILED")throw new Error("Shopify could not process the video.");
  if(r.node.fileStatus!=="READY")return {ready:false};
  await importFile(admin,job.fileId,title);
  await db.reelUpload.updateMany({where:{id:ticket,shop},data:{state:"done"}});
  return {ready:true};
}
