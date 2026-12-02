import {runMaintenance,operation} from "../reeltap/maintenance.server";
import {reserveUsage} from "../reeltap/quota.server";
import {requireActivePlan} from "../reeltap/pricing.server";
import { timingSafeEqual } from "node:crypto";
import type { ActionFunctionArgs } from "react-router";
import db from "../db.server";
import { unauthenticated } from "../shopify.server";
import { listSources,getField,syncInstagram,instagramConfigured,refreshSmartPlaylists,runProductIndexBatch } from "../reeltap/shopify-content.server";
import {syncTikTok,tiktokConfigured} from "../reeltap/tiktok.server";
import {runCampaigns} from "../reeltap/campaign.server";
import {runSocialHealthBatch} from "../reeltap/social-health.server";
import {prune} from "../reeltap/analytics.server";
const HOUR=3600000;
export async function action({request}:ActionFunctionArgs){
  const secret=process.env.REELTAP_SYNC_SECRET||"";
  const supplied=request.headers.get("authorization")||"";
  const expected=Buffer.from("Bearer "+secret), actual=Buffer.from(supplied);
  if(secret.length<32||actual.length!==expected.length||!timingSafeEqual(actual,expected))return new Response("Unauthorized",{status:401});

  const now=new Date(),shop=new URL(request.url).searchParams.get("shop");
  if(shop&&!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop))return Response.json({error:"Invalid shop"},{status:400});
  // Scheduler pages through installed shops; bounded batch avoids a long-running request.
  const after=new URL(request.url).searchParams.get("after")||"";
  const installed=await db.session.findMany({where:{isOnline:false,shop:shop||{gt:after}},select:{shop:true},distinct:["shop"],orderBy:{shop:"asc"},take:3});
  const results=[];
  for(const {shop:domain} of installed){
    try{const {admin}=await unauthenticated.admin(domain);const campaigns=await runCampaigns(admin,domain);await operation(domain,"campaigns",campaigns.failed?"attention":"ok",campaigns.done);await runMaintenance(admin,domain);}catch{await operation(domain,"maintenance","attention").catch(()=>{}); }
    await db.reelSyncState.upsert({where:{shop:domain},create:{shop:domain},update:{}});
    const lock=await db.reelSyncState.updateMany({where:{shop:domain,nextRun:{lte:now},OR:[{lockedUntil:null},{lockedUntil:{lt:now}}]},data:{lockedUntil:new Date(Date.now()+15*60000),status:"running"}});
    if(!lock.count)continue;
    try{
      const {admin}=await unauthenticated.admin(domain);
      await requireActivePlan(admin,domain);
      const state=await db.reelSyncState.findUniqueOrThrow({where:{shop:domain}});
      try{const index=await runProductIndexBatch(admin,state.indexCursor);await db.reelSyncState.updateMany({where:{shop:domain},data:{indexCursor:index.cursor}});}catch{/* Retry from the saved index cursor. */}
      try{const health=await runSocialHealthBatch(admin,state.healthCursor);await db.reelSyncState.updateMany({where:{shop:domain},data:{healthCursor:health.cursor}});}catch{/* Resume from the saved cursor; do not interrupt import sync. */}
      const page=instagramConfigured()?await listSources(admin,state.cursor,5):{nodes:[],pageInfo:{hasNextPage:false,endCursor:null}};
      let failed=0,added=0;
      for(const source of page.nodes){
        try{await reserveUsage(admin,domain,"syncs");added+=(await syncInstagram(admin,getField(source,"username"))).added;}catch{failed++;}
      }
      const next=page.pageInfo.hasNextPage?page.pageInfo.endCursor:null;
      let tiktokAdded=0;
      if(!next&&tiktokConfigured()&&await db.reelTikTok.findFirst({where:{shop:domain,confirmed:true},select:{shop:true}})){
        try{await reserveUsage(admin,domain,"syncs");tiktokAdded=(await syncTikTok(admin,domain)).added;}catch{failed++;}
      }
      const refreshed=next?0:await refreshSmartPlaylists(admin,domain);
      await db.reelSyncState.update({where:{shop:domain},data:{cursor:next,lastRun:now,lockedUntil:null,status:failed?"partial":"success",nextRun:new Date(Date.now()+(next?0:failed?HOUR:4*HOUR))}});
      await operation(domain,"sync",failed?"attention":"ok",added+tiktokAdded);
      results.push({shop:domain,added,tiktokAdded,failed,refreshed,more:Boolean(next)});
    }catch{
      await db.reelSyncState.updateMany({where:{shop:domain},data:{lockedUntil:null,status:"failed",nextRun:new Date(Date.now()+HOUR)}});
      await operation(domain,"sync","attention").catch(()=>{});
      results.push({shop:domain,error:"Sync failed"});
    }
  }
  await prune();
  return Response.json({results,nextShop:!shop&&installed.length===3?installed[installed.length-1].shop:null});
}
