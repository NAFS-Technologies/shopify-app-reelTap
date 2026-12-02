import db from "../db.server";
import {runProductIndexBatch,type Admin} from "./shopify-content.server";
import {indexWindowQuery} from "./index-window.mjs";
import {operation} from "./maintenance.server";
export async function advanceIndex(admin:Admin,shop:string,rebuild=false){
  const now=new Date();
  await db.reelSyncState.upsert({where:{shop},create:{shop},update:{}});
  const claim=await db.reelSyncState.updateMany({where:{shop,OR:[{indexLease:null},{indexLease:{lt:now}}]},data:{indexLease:new Date(now.getTime()+10*60000)}});
  if(!claim.count)return {indexed:0,cursor:"busy"};
  try{
    const state=await db.reelSyncState.findUniqueOrThrow({where:{shop}});
    const until=rebuild?now:state.indexUntil||now, since=rebuild?null:state.indexWatermark;
    const cursor=rebuild||!state.indexUntil?null:state.indexCursor;
    await db.reelSyncState.update({where:{shop},data:{indexUntil:until,indexWatermark:since,indexCursor:cursor}});
    const result=await runProductIndexBatch(admin,cursor,indexWindowQuery(since,until));
    await db.reelSyncState.update({where:{shop},data:{indexCursor:result.cursor,indexUntil:result.cursor?until:null,indexWatermark:result.cursor?since:until}});
    await operation(shop,"product-index","ok",result.indexed);
    return result;
  }catch(e){await operation(shop,"product-index","attention").catch(()=>{});throw e;}
  finally{await db.reelSyncState.updateMany({where:{shop},data:{indexLease:null}});}
}
