import db from "../db.server";
import {getVideo,setVideoState,type Admin} from "./shopify-content.server";
import {validSchedule,safeVideoHandles} from "./library.mjs";
import {requireActivePlan} from "./pricing.server";
export async function listCampaigns(shop:string){
  return db.reelCampaign.findMany({where:{shop},orderBy:{updatedAt:"desc"},take:100});
}
export async function scheduleCampaign(admin:Admin,shop:string,handle:string,start:string,end:string){
  safeVideoHandles([handle]);
  const dates=validSchedule(start,end);
  if(!dates.start&&!dates.end)throw new Error("Choose a publish or unpublish time.");
  if(!await getVideo(admin,handle))throw new Error("Video not found.");
  const existing=await db.reelCampaign.findUnique({where:{shop_handle:{shop,handle}}});
  if(existing?.lockedUntil&&existing.lockedUntil>new Date())throw new Error("Campaign is processing; try again after it completes.");
  await db.reelCampaign.upsert({where:{shop_handle:{shop,handle}},create:{shop,handle,startAt:dates.start?new Date(dates.start):null,endAt:dates.end?new Date(dates.end):null,startDone:!dates.start,endDone:!dates.end},update:{startAt:dates.start?new Date(dates.start):null,endAt:dates.end?new Date(dates.end):null,startDone:!dates.start,endDone:!dates.end,status:"scheduled",lockedUntil:null,nextAttempt:new Date()}});
}
export async function cancelCampaign(shop:string,handle:string){
  await db.reelCampaign.deleteMany({where:{shop,handle,OR:[{lockedUntil:null},{lockedUntil:{lt:new Date()}}]}});
}
export async function runCampaigns(admin:Admin,shop:string){
  const now=new Date();
  const jobs=await db.reelCampaign.findMany({where:{shop,nextAttempt:{lte:now},AND:[{OR:[{lockedUntil:null},{lockedUntil:{lt:now}}]},{OR:[{startDone:false,startAt:{lte:now}},{endDone:false,endAt:{lte:now}}]}]},take:15,orderBy:{updatedAt:"asc"}});
  let done=0,failed=0;
  for(const job of jobs){
    const lock=await db.reelCampaign.updateMany({where:{shop,handle:job.handle,updatedAt:job.updatedAt,OR:[{lockedUntil:null},{lockedUntil:{lt:now}}]},data:{lockedUntil:new Date(Date.now()+5*60000)}});
    if(!lock.count)continue;
    const endDue=!job.endDone&&job.endAt!==null&&job.endAt<=now;
    try{
      if(endDue)await setVideoState(admin,job.handle,false);
      else{await requireActivePlan(admin,shop);await setVideoState(admin,job.handle,true);}
      await db.reelCampaign.update({where:{shop_handle:{shop,handle:job.handle}},data:{startDone:true,endDone:endDue||job.endDone,lockedUntil:null,status:endDue||job.endDone?"completed":"published"}});
      done++;
    }catch{
      await db.reelCampaign.updateMany({where:{shop,handle:job.handle},data:{lockedUntil:null,nextAttempt:new Date(Date.now()+30*60000),status:"retry"}});
      failed++;
    }
  }
  return {done,failed};
}
