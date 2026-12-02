import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import db from "../db.server";
import {gql,type Admin} from "./shopify-content.server";
import {normalizeEvent,taggedLines} from "./analytics-core.mjs";
const dayMs=86400000;
const digest=(value:string)=>createHmac("sha256",process.env.SHOPIFY_API_SECRET||"").update(value).digest("hex");
export const orderHash=(shop:string,id:string)=>digest(shop+":order:"+id.replace(/^gid:\/\/shopify\/Order\//,""));
export async function pixelStatus(admin:Admin,shop:string){
  const data=await gql<{webPixel:{id:string}|null}>(admin,"query ReelTapPixel{webPixel{id}}").catch(()=>null);
  return {enabled:Boolean(data?.webPixel),configured:Boolean(await db.reelPixel.findUnique({where:{shop}})),available:true};
}
export async function enablePixel(admin:Admin,shop:string){
  const url=new URL("/api/reeltap-events",process.env.SHOPIFY_APP_URL||"");
  if(url.protocol!=="https:")throw new Error("Analytics requires an HTTPS app URL.");
  const key=randomBytes(32).toString("hex");
  const settings=JSON.stringify({endpoint:url.toString(),shop,key});
  const existing=await gql<{webPixel:{id:string}|null}>(admin,"query ReelTapPixel{webPixel{id}}").catch(()=>({webPixel:null}));
  const data=existing.webPixel
    ?await gql<{webPixelUpdate:{webPixel:{id:string}|null;userErrors:{message:string}[]}}>(admin,"mutation UpdatePixel($id:ID!,$pixel:WebPixelInput!){webPixelUpdate(id:$id,webPixel:$pixel){webPixel{id} userErrors{message}}}",{id:existing.webPixel.id,pixel:{settings}}).then(r=>r.webPixelUpdate)
    :await gql<{webPixelCreate:{webPixel:{id:string}|null;userErrors:{message:string}[]}}>(admin,"mutation CreatePixel($pixel:WebPixelInput!){webPixelCreate(webPixel:$pixel){webPixel{id} userErrors{message}}}",{pixel:{settings}}).then(r=>r.webPixelCreate);
  if(data.userErrors.length||!data.webPixel)throw new Error("Pixel could not be activated. Deploy the extension and approve pixel permissions.");
  await db.reelPixel.upsert({where:{shop},create:{shop,keyHash:digest(key)},update:{keyHash:digest(key)}});
}
export async function disablePixel(admin:Admin,shop:string){
  const existing=await gql<{webPixel:{id:string}|null}>(admin,"query ReelTapPixel{webPixel{id}}");
  if(existing.webPixel){
    const r=await gql<{webPixelDelete:{userErrors:{message:string}[]}}>(admin,"mutation DeletePixel($id:ID!){webPixelDelete(id:$id){userErrors{message}}}",{id:existing.webPixel.id});
    if(r.webPixelDelete.userErrors.length)throw new Error("Could not disable pixel.");
  }
  await db.reelPixel.deleteMany({where:{shop}});
}
const rate=new Map<string,{minute:number;count:number}>();
export async function ingest(shop:string,key:string,data:unknown){
  if(!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop)||! /^[a-f0-9]{64}$/.test(key))return 403;
  const pixel=await db.reelPixel.findUnique({where:{shop}});
  if(!pixel||!timingSafeEqual(Buffer.from(pixel.keyHash),Buffer.from(digest(key))))return 403;
  const event=normalizeEvent(data);if(!event)return 400;
  const minute=Math.floor(Date.now()/60000);
  if(rate.size>10000)for(const [name,entry] of rate)if(entry.minute<minute)rate.delete(name);
  if(rate.size>=10000&&!rate.has(shop))return 429;
  const previous=rate.get(shop), count=previous?.minute===minute?previous.count+1:1;
  rate.set(shop,{minute,count});if(count>600)return 429;
  const id=digest(shop+":event:"+event.id+":"+event.kind+":"+event.video+":"+event.widget);
  await db.reelEvent.upsert({where:{id},create:{id,shop,video:event.video,widget:event.widget,kind:event.kind,amount:event.amount},update:{}});
  return 204;
}
type OrderPayload={id?:string|number;admin_graphql_api_id?:string;cancelled_at?:string|null;test?:boolean;financial_status?:string;line_items?:unknown;currency?:string};
export async function recordPaid(shop:string,payload:OrderPayload){
  const id=payload.admin_graphql_api_id||String(payload.id||"");
  if(!id||payload.test||payload.cancelled_at||payload.financial_status!=="paid")return;
  if(!await db.session.findFirst({where:{shop,isOnline:false},select:{id:true}}))return;
  const lines=taggedLines(payload);
  if(!lines.length)return;
  const hash=orderHash(shop,id);
  await db.$transaction(async tx=>{
    const order=await tx.reelOrder.upsert({where:{id:hash},create:{id:hash,shop},update:{}});
    if(order.cancelled)return;
    if(await tx.reelSale.count({where:{orderId:hash}}))return;
    await tx.reelSale.deleteMany({where:{orderId:hash}});
    await tx.reelSale.createMany({data:lines.map(line=>({...line,shop,orderId:hash}))});
  });
}
export async function cancelOrder(shop:string,payload:OrderPayload){
  const id=payload.admin_graphql_api_id||String(payload.id||"");if(!id||payload.test)return;
  const hash=orderHash(shop,id);
  if(!taggedLines(payload).length&&!await db.reelOrder.findUnique({where:{id:hash}}))return;
  if(!await db.session.findFirst({where:{shop,isOnline:false},select:{id:true}}))return;
  await db.$transaction(async tx=>{
    await tx.reelOrder.upsert({where:{id:hash},create:{id:hash,shop,cancelled:true},update:{cancelled:true}});
    await tx.reelSale.deleteMany({where:{orderId:hash}});
  });
}
export async function removeShopData(shop:string){
  await db.$transaction([db.reelSale.deleteMany({where:{shop}}),db.reelOrder.deleteMany({where:{shop}}),db.reelEvent.deleteMany({where:{shop}}),db.reelPixel.deleteMany({where:{shop}}),db.reelUpload.deleteMany({where:{shop}}),db.reelSyncState.deleteMany({where:{shop}}),db.reelTikTok.deleteMany({where:{shop}}),db.reelOAuthState.deleteMany({where:{shop}}),db.session.deleteMany({where:{shop}})]);
}
export async function redactOrders(shop:string,ids:(string|number)[]){
  const hashes=ids.map(id=>orderHash(shop,String(id)));
  await db.$transaction([db.reelSale.deleteMany({where:{shop,orderId:{in:hashes}}}),db.reelOrder.deleteMany({where:{shop,id:{in:hashes}}})]);
}
export async function prune(){
  const before=new Date(Date.now()-90*dayMs);
  await db.$transaction([db.reelEvent.deleteMany({where:{createdAt:{lt:before}}}),db.reelSale.deleteMany({where:{createdAt:{lt:before}}}),db.reelOrder.deleteMany({where:{createdAt:{lt:before}}}),db.reelUpload.deleteMany({where:{expiresAt:{lt:new Date()}}}),db.reelOAuthState.deleteMany({where:{expiresAt:{lt:new Date()}}})]);
}
export async function report(shop:string,days:number){
  const since=new Date(Date.now()-days*dayMs);
  const [events,byVideo,sales,orders,byWidget,videoSales,widgetSales]=await Promise.all([
    db.reelEvent.groupBy({by:["kind"],where:{shop,createdAt:{gte:since}},_sum:{amount:true}}),
    db.reelEvent.groupBy({by:["video","kind"],where:{shop,createdAt:{gte:since}},_sum:{amount:true}}),
    db.reelSale.groupBy({by:["currency"],where:{shop,createdAt:{gte:since}},_sum:{amountMicros:true,quantity:true}}),
    db.reelSale.findMany({where:{shop,createdAt:{gte:since}},select:{orderId:true},distinct:["orderId"]}),
    db.reelEvent.groupBy({by:["widget","kind"],where:{shop,createdAt:{gte:since}},_sum:{amount:true}}),
    db.reelSale.groupBy({by:["video","currency"],where:{shop,createdAt:{gte:since}},_sum:{amountMicros:true,quantity:true}}),
    db.reelSale.groupBy({by:["widget","currency"],where:{shop,createdAt:{gte:since}},_sum:{amountMicros:true,quantity:true}})
  ]);
  const counts=Object.fromEntries(events.map(e=>[e.kind,e._sum.amount||0]));
  const summarize=(rows:{video?:string;widget?:string;kind:string;_sum:{amount:number|null}}[],key:"video"|"widget",saleIds:string[])=>{
    const map=new Map<string,Record<string,number>>();
    for(const row of rows){const id=row[key]||"", item=map.get(id)||{};item[row.kind]=row._sum.amount||0;map.set(id,item);}
    for(const id of saleIds)if(!map.has(id))map.set(id,{});
    return [...map.entries()].map(([id,metrics])=>({id,metrics})).sort((a,b)=>(b.metrics.add_to_cart||0)-(a.metrics.add_to_cart||0)||(b.metrics.open||0)-(a.metrics.open||0)).slice(0,50);
  };
  return {counts,orders:orders.length,sales:sales.map(s=>({currency:s.currency,amount:Number(s._sum.amountMicros||0n)/1000000,quantity:s._sum.quantity||0})),videos:summarize(byVideo,"video",videoSales.map(s=>s.video)),widgets:summarize(byWidget,"widget",widgetSales.map(s=>s.widget)),videoSales:videoSales.map(s=>({id:s.video,currency:s.currency,amount:Number(s._sum.amountMicros||0n)/1000000,quantity:s._sum.quantity||0})),widgetSales:widgetSales.map(s=>({id:s.widget,currency:s.currency,amount:Number(s._sum.amountMicros||0n)/1000000,quantity:s._sum.quantity||0}))};
}
