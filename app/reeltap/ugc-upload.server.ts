import {randomUUID} from "node:crypto";
import db from "../db.server";
import {unauthenticated} from "../shopify.server";
import {lookupIntake} from "./ugc.server";
import {submissionName} from "./ugc-core.mjs";
import {validateUploadInput,validStagedTarget} from "./ugc-upload-core.mjs";
import {beginUpload,finishUpload} from "./upload.server";
import {requireActivePlan} from "./pricing.server";
import {reserveUsage} from "./quota.server";
export async function beginCustomerUpload(token:string,input:{name:string;mime:string;size:number;creator:string;rights:boolean}){
  if(!input.rights)throw new Error("Confirm that you have permission to upload and that the Shopify-hosted file may be public.");
  validateUploadInput(input.name,input.mime,input.size);
  const creator=submissionName(input.creator),link=await lookupIntake(token);
  if(!link?.allowUploads||link.uploadCount>=20)throw new Error("Uploads are unavailable for this link.");
  const {admin}=await unauthenticated.admin(link.shop);
  await requireActivePlan(admin,link.shop);await reserveUsage(admin,link.shop,"ugcUploads");
  const claimed=await db.reelIntake.updateMany({where:{id:link.id,revoked:false,allowUploads:true,expiresAt:{gt:new Date()},count:{lt:200},uploadCount:{lt:20}},data:{count:{increment:1},uploadCount:{increment:1}}});
  if(claimed.count!==1)throw new Error("Submission link exhausted.");
  const id=randomUUID(),ext=input.mime==="video/quicktime"?"mov":input.mime==="video/webm"?"webm":"mp4",target=await beginUpload(admin,link.shop,"reeltap-ugc-"+id+"."+ext,input.mime,input.size);
  if(!validStagedTarget(target.url))throw new Error("Shopify returned an unsupported upload host.");
  await db.reelSubmission.create({data:{id,shop:link.shop,permalink:"upload:"+id,creator,rights:true,intakeId:link.id,uploadTicket:target.ticket,status:"uploading"}});
  return {submission:id,url:target.url,parameters:target.parameters};
}
export async function finishCustomerUpload(token:string,submission:string){
  // A final reserved slot may exhaust the intake, but must still be allowed to finish.
  const link=await lookupIntake(token,true);
  if(!link?.allowUploads||! /^[a-f0-9-]{36}$/.test(submission))throw new Error("Upload link unavailable.");
  const row=await db.reelSubmission.findFirst({where:{id:submission,shop:link.shop,intakeId:link.id}});
  if(!row||!row.uploadTicket)throw new Error("Upload not found.");
  if(row.status==="pending"&&row.fileId)return {submitted:true};
  if(row.status!=="uploading")throw new Error("Upload is no longer available.");
  const {admin}=await unauthenticated.admin(link.shop);
  const result=await finishUpload(admin,link.shop,row.uploadTicket,"Customer video · "+row.creator);
  await db.reelSubmission.updateMany({where:{id:row.id,shop:link.shop,intakeId:link.id,status:"uploading"},data:{fileId:result.fileId,status:"pending"}});
  return {submitted:true};
}
