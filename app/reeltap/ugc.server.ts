import {createHash,randomBytes,randomUUID} from "node:crypto";
import db from "../db.server";
import {parseSocial} from "./social.mjs";
import {submissionName,validSubmissionToken,eligibleLink} from "./ugc-core.mjs";
import {importSocial,importFile,type Admin} from "./shopify-content.server";
const digest=(token:string)=>createHash("sha256").update(token).digest("hex");
export async function createIntake(shop:string,allowUploads=false){
  const raw=randomBytes(32).toString("base64url"),id=digest(raw);
  const url=new URL("/ugc/"+raw,process.env.SHOPIFY_APP_URL||"");
  if(url.protocol!=="https:")throw new Error("A public HTTPS app URL is required.");
  await db.$transaction([db.reelIntake.updateMany({where:{shop,revoked:false},data:{revoked:true}}),db.reelIntake.create({data:{id,shop,allowUploads,expiresAt:new Date(Date.now()+30*86400000)}})]);
  return url.href;
}
export async function revokeIntake(shop:string){await db.reelIntake.updateMany({where:{shop,revoked:false},data:{revoked:true}});}
export async function lookupIntake(raw:string,allowExhausted=false){
  if(!validSubmissionToken(raw))return null;
  const link=await db.reelIntake.findUnique({where:{id:digest(raw)}});
  return (allowExhausted?Boolean(link&&!link.revoked&&link.expiresAt>new Date()):eligibleLink(link))?link:null;
}
export async function acceptSubmission(raw:string,input:{link:string;creator:string;rights:boolean}){
  if(!input.rights)throw new Error("Confirm you have the rights to share the video.");
  const source=parseSocial(input.link),creator=submissionName(input.creator);
  if(!validSubmissionToken(raw))throw new Error("Submission link unavailable.");
  const id=digest(raw);
  await db.$transaction(async tx=>{
    const link=await tx.reelIntake.findUnique({where:{id}});
    if(!link||!eligibleLink(link))throw new Error("Submission link expired or unavailable.");
    if(await tx.reelSubmission.findUnique({where:{shop_permalink:{shop:link.shop,permalink:source.permalink}}}))throw new Error("This video has already been submitted.");
    const lock=await tx.reelIntake.updateMany({where:{id,revoked:false,expiresAt:{gt:new Date()},count:{lt:200}},data:{count:{increment:1}}});
    if(!lock.count)throw new Error("Submission link unavailable.");
    await tx.reelSubmission.create({data:{id:randomUUID(),shop:link.shop,permalink:source.permalink,creator,rights:true}});
  });
}
export async function intakeStatus(shop:string){
  const [active,items]=await Promise.all([db.reelIntake.findFirst({where:{shop,revoked:false,expiresAt:{gt:new Date()}},select:{expiresAt:true,count:true,allowUploads:true,uploadCount:true}}),db.reelSubmission.findMany({where:{shop},orderBy:{createdAt:"desc"},take:100})]);
  return {active,items};
}
export async function moderateSubmission(admin:Admin,shop:string,id:string,decision:string){
  if(!/^[a-f0-9-]{36}$/.test(id)||!["approve","reject","delete"].includes(decision))throw new Error("Invalid moderation action.");
  if(decision==="delete"){const row=await db.reelSubmission.findFirst({where:{shop,id}});if(!row)return;if(["processing","uploading","cleanup_queued","cleanup_processing"].includes(row.status)||row.fileId&&["rejected","abandoned","cleanup_blocked"].includes(row.status))throw new Error("Resolve file cleanup before removing this record.");await db.reelSubmission.deleteMany({where:{shop,id,status:row.status}});return;}
  if(decision==="reject"){await db.reelSubmission.updateMany({where:{shop,id,status:"pending"},data:{status:"rejected"}});return;}
  const row=await db.reelSubmission.findFirst({where:{shop,id,status:"pending",rights:true}});
  if(!row)throw new Error("Submission no longer pending.");
  const claim=await db.reelSubmission.updateMany({where:{shop,id,status:"pending"},data:{status:"processing"}});
  if(!claim.count)throw new Error("Submission already processing.");
  try{
    const imported=row.fileId?await importFile(admin,row.fileId,"Customer video · "+row.creator,row.creator):await importSocial(admin,row.permalink,"",{creator:row.creator,onlyNew:true});
    await db.reelSubmission.updateMany({where:{shop,id},data:{status:imported?"imported":"duplicate"}});
  }catch(e){await db.reelSubmission.updateMany({where:{shop,id},data:{status:"pending"}});throw e;}
}
