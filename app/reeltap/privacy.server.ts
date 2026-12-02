import { createHmac } from "node:crypto";
import db from "../db.server";
import { orderHash } from "./analytics.server";

export async function queueDataRequest(shop:string,payload:{data_request?:{id?:unknown};orders_requested?:unknown}){
  const ref=String(payload.data_request?.id||"");
  if(!/^\d{1,30}$/.test(ref)||!Array.isArray(payload.orders_requested))throw new Error("Invalid data request.");
  // Preserve only the Shopify request reference and pseudonymous order hashes.
  const orderHashes=[...new Set(payload.orders_requested.map(value=>String(value)).filter(value=>/^\d{1,30}$/.test(value)).map(value=>orderHash(shop,value)))];
  if(orderHashes.length>10000)throw new Error("Data request exceeds supported size; manual processing required.");
  const id=createHmac("sha256",process.env.SHOPIFY_API_SECRET||"").update(shop+":privacy:"+ref).digest("hex");
  await db.$transaction(async tx=>{
    const redacted=await tx.reelOrder.findMany({where:{shop,redacted:true,id:{in:orderHashes}},select:{id:true}});
    const removed=new Set(redacted.map(row=>row.id));
    await tx.reelPrivacyRequest.upsert({where:{id},create:{id,shop,requestRef:ref,orderHashes:JSON.stringify(orderHashes.filter(hash=>!removed.has(hash)))},update:{}});
  });
}
export async function privacyRequests(shop:string){
  return db.reelPrivacyRequest.findMany({where:{shop},select:{id:true,requestRef:true,createdAt:true,resolvedAt:true},orderBy:[{resolvedAt:"asc"},{createdAt:"asc"}],take:100});
}
export async function privacyReport(shop:string,id:string){
  const row=await db.reelPrivacyRequest.findFirst({where:{id,shop}});
  if(!row)throw new Response("Request not found",{status:404});
  const hashes:unknown=JSON.parse(row.orderHashes);
  if(!Array.isArray(hashes)||hashes.some(v=>typeof v!=="string"||!/^[a-f0-9]{64}$/.test(v)))throw new Error("Request data invalid.");
  const matches=await db.reelSale.findMany({where:{shop,orderId:{in:hashes}},select:{orderId:true,video:true,widget:true,currency:true,amountMicros:true,quantity:true,createdAt:true}});
  return {requestReference:row.requestRef,receivedAt:row.createdAt.toISOString(),requestedOrderCount:hashes.length,records:matches.map(m=>({...m,amountMicros:m.amountMicros.toString(),createdAt:m.createdAt.toISOString()})),notes:"Amounts represent retained tagged merchandise estimates. ReelTap does not retain buyer names, contact details or customer IDs. Order references are pseudonymous. Anonymous engagement events cannot be associated with individual customers."};
}
export async function markDataRequestDelivered(shop:string,id:string){
  await db.reelPrivacyRequest.updateMany({where:{shop,id,resolvedAt:null},data:{resolvedAt:new Date(),orderHashes:"[]"}});
}
