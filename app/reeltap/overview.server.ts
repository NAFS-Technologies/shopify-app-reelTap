import db from "../db.server";
import {timeBuckets} from "./ux.mjs";
export async function engagementTrend(shop:string,days=28){
 const buckets=timeBuckets(new Date(),days,7);
 return Promise.all(buckets.map(async ({start,end})=>{
 const value=await db.reelEvent.aggregate({where:{shop,kind:"open",createdAt:{gte:start,lt:end}},_sum:{amount:true}});
 return {label:start.toISOString().slice(5,10),value:value._sum.amount||0};
 }));
}
