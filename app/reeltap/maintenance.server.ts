import db from "../db.server";
import {gql,hasNativeFile,type Admin} from "./shopify-content.server";
const HOUR=3600000;
export async function operation(shop:string,kind:string,status:string,count=0){
  await db.reelOperation.upsert({where:{shop_kind:{shop,kind}},create:{shop,kind,status,count},update:{status,count,checkedAt:new Date()}});
}
export async function queueCleanup(shop:string,id:string){
  const updated=await db.reelSubmission.updateMany({where:{shop,id,status:{in:["rejected","abandoned"]},fileId:{not:null},intakeId:{not:null}},data:{status:"cleanup_queued",cleanupAt:new Date(Date.now()+24*HOUR)}});
  if(!updated.count)throw new Error("Only rejected or abandoned customer files can be queued.");
}
export async function cancelCleanup(shop:string,id:string){
  const r=await db.reelSubmission.updateMany({where:{shop,id,status:"cleanup_queued"},data:{status:"rejected",cleanupAt:null}});
  if(!r.count)throw new Error("Cleanup is no longer cancellable.");
}
export async function runMaintenance(admin:Admin,shop:string){
  const now=new Date(),old=new Date(now.getTime()-2*HOUR);
  // Recover completed file registrations before expiring their upload tickets.
  const stale=await db.reelSubmission.findMany({where:{shop,status:"uploading",createdAt:{lt:old}},take:30});
  let abandoned=0,deleted=0,blocked=0;
  for(const row of stale){
    const job=row.uploadTicket?await db.reelUpload.findFirst({where:{shop,id:row.uploadTicket}}):null;
    if(job?.state==="creating")continue; // uncertain remote state; never delete blindly
    await db.reelSubmission.updateMany({where:{shop,id:row.id,status:"uploading"},data:{fileId:row.fileId||job?.fileId||null,status:"abandoned"}});abandoned++;
  }
  const queued=await db.reelSubmission.findMany({where:{shop,status:"cleanup_queued",cleanupAt:{lte:now},fileId:{not:null}},take:10});
  for(const row of queued){
    if(!row.fileId||!row.intakeId||!/^gid:\/\/shopify\/Video\/\d+$/.test(row.fileId))continue;
    const claim=await db.reelSubmission.updateMany({where:{shop,id:row.id,status:"cleanup_queued"},data:{status:"cleanup_processing",cleanupAt:null}});
    if(!claim.count)continue;
    try{
      if(await hasNativeFile(admin,row.fileId)){await db.reelSubmission.updateMany({where:{shop,id:row.id},data:{status:"cleanup_blocked"}});blocked++;continue;}
      const result=await gql<{node:{__typename:string}|null}>(admin,"query CleanupFile($id:ID!){node(id:$id){__typename}}",{id:row.fileId});
      if(result.node&&result.node.__typename!=="Video")throw new Error("Unexpected file");
      if(result.node){
        const out=await gql<{fileDelete:{deletedFileIds:string[];userErrors:{message:string}[]}}>(admin,"mutation CleanupFile($ids:[ID!]!){fileDelete(fileIds:$ids){deletedFileIds userErrors{message}}}",{ids:[row.fileId]});
        if(out.fileDelete.userErrors.length||!out.fileDelete.deletedFileIds.includes(row.fileId))throw new Error("File deletion failed");
      }
      await db.reelSubmission.updateMany({where:{shop,id:row.id},data:{fileId:null,uploadTicket:null,status:"cleaned"}});deleted++;
    }catch{await db.reelSubmission.updateMany({where:{shop,id:row.id},data:{status:"cleanup_blocked"}});blocked++;}
  }
  await operation(shop,"maintenance",blocked?"attention":"ok",abandoned+deleted);
  return {abandoned,deleted,blocked};
}
