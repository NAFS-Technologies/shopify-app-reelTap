import db from "../db.server";
import {report} from "./analytics.server";
import {creatorReport} from "./creator.server";
import {closedWeek} from "./week.mjs";
import type {Admin} from "./shopify-content.server";
export async function weeklyReport(shop:string,refresh=false){
 const {week,start,end}=closedWeek();
 const existing=await db.reelWeeklyReport.findUnique({where:{shop_week:{shop,week}}});
 if(existing&&!refresh)return existing;
 const data=await report(shop,7,0,end);
 const summary=JSON.stringify({counts:data.counts,orders:data.orders,sales:data.sales,top:data.videos.slice(0,5)});
 return db.reelWeeklyReport.upsert({where:{shop_week:{shop,week}},create:{shop,week,startAt:start,summary},update:{summary,createdAt:new Date()}});
}
export async function freezeCreatorWeek(admin:Admin,shop:string,expectedWeek:string){
 const {week,start,end}=closedWeek();
 if(expectedWeek!==week)throw new Error("Reporting week changed. Reload and review.");
 if(await db.reelCommissionSnapshot.findUnique({where:{shop_week:{shop,week}}}))throw new Error("This week is already recorded.");
 const data=await creatorReport(admin,shop,start,end);
 if(data.limited)throw new Error("Creator mappings are incomplete. Cannot record a reliable snapshot.");
 const rows=data.rows.filter(r=>r.rateBps!==null);
 if(!rows.length)throw new Error("No approved creator estimates for this week.");
 return db.reelCommissionSnapshot.create({data:{shop,week,startAt:start,summary:JSON.stringify(rows)}});
}
export async function reportInbox(shop:string){
 const [reports,ledger,ops,privacy,pending]=await Promise.all([db.reelWeeklyReport.findMany({where:{shop},orderBy:{week:"desc"},take:13}),db.reelCommissionSnapshot.findMany({where:{shop},orderBy:{week:"desc"},take:13}),db.reelOperation.findMany({where:{shop},orderBy:{checkedAt:"desc"}}),db.reelPrivacyRequest.count({where:{shop,resolvedAt:null}}),db.reelSubmission.count({where:{shop,status:"pending"}})]);
 return {reports:reports.map(r=>({week:r.week,createdAt:r.createdAt.toISOString(),data:JSON.parse(r.summary)})),ledger:ledger.map(r=>({week:r.week,createdAt:r.createdAt.toISOString(),data:JSON.parse(r.summary)})),ops:ops.map(r=>({kind:r.kind,status:r.status,checkedAt:r.checkedAt.toISOString()})),privacy,pending};
}
