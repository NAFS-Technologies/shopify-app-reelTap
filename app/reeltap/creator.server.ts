import db from "../db.server";
import {normalizeCreatorTerms,commissionMicros} from "./creator-core.mjs";
import {getVideo,type Admin} from "./shopify-content.server";
export async function saveCreator(shop:string,input:{name:string;percent:string;reference:string;approved:boolean}){
  const row=normalizeCreatorTerms(input.name,input.percent,input.reference,input.approved);
  await db.reelCreator.upsert({where:{shop_name:{shop,name:row.name}},create:{shop,...row},update:{rateBps:row.rateBps,reference:row.reference,approved:row.approved}});
}
export async function creatorReport(admin:Admin,shop:string){
  const [profiles,sales]=await Promise.all([db.reelCreator.findMany({where:{shop},orderBy:{name:"asc"},take:200}),db.reelSale.groupBy({by:["video","currency"],where:{shop,createdAt:{gte:new Date(Date.now()-30*86400000)}},_sum:{amountMicros:true,quantity:true}})]);
  const handles=[...new Set(sales.map(r=>r.video))].slice(0,100);
  const names=new Map<string,string>();
  // Resolve current creator metadata for attributed videos only; no customer details.
  for(let i=0;i<handles.length;i+=5){const page=await Promise.all(handles.slice(i,i+5).map(h=>getVideo(admin,h).catch(()=>null)));for(const v of page)if(v?.creator)names.set(v.handle,v.creator);}
  const totals=new Map<string,{creator:string;currency:string;amount:bigint;quantity:number}>();
  for(const sale of sales){const creator=names.get(sale.video);if(!creator)continue;const key=JSON.stringify([creator,sale.currency]),previous=totals.get(key)||{creator,currency:sale.currency,amount:0n,quantity:0};previous.amount+=sale._sum.amountMicros||0n;previous.quantity+=sale._sum.quantity||0;totals.set(key,previous);}
  return {profiles,limited:new Set(sales.map(r=>r.video)).size>100,rows:[...totals.values()].map(r=>{const profile=profiles.find(p=>p.name===r.creator);return {creator:r.creator,currency:r.currency,amount:Number(r.amount)/1000000,quantity:r.quantity,estimate:profile?.approved?Number(commissionMicros(r.amount,profile.rateBps))/1000000:null};})};
}
