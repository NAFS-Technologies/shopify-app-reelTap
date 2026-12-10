import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import db from "../db.server";
import {gql,type Admin} from "./shopify-content.server";
import {normalizeEvent,taggedLines,hasTaggedLine} from "./analytics-core.mjs";
import {experimentEvent,compareArms} from "./experiment.mjs";
import {validShopDomain,createLimiter} from "./rate.mjs";
import {snapshotDecision} from "./order-snapshot.mjs";
import {dataAgreementRequired} from "./data-agreement.server";
const dayMs=86400000;
const digest=(value:string)=>createHmac("sha256",process.env.SHOPIFY_API_SECRET||"").update(value).digest("hex");
export const orderHash=(shop:string,id:string)=>digest(shop+":order:"+id.replace(/^gid:\/\/shopify\/Order\//,""));
async function setStorefrontTracking(admin:Admin,enabled:boolean){
  const data=await gql<{currentAppInstallation:{id:string}}>(admin,"query ReelTapInstallation{currentAppInstallation{id}}");
  const result=await gql<{metafieldsSet:{userErrors:{message:string}[]}}>(admin,"mutation ReelTapTracking($input:[MetafieldsSetInput!]!){metafieldsSet(metafields:$input){userErrors{message}}}",{input:[{ownerId:data.currentAppInstallation.id,namespace:"reeltap",key:"tracking_enabled",type:"boolean",value:String(enabled)}]});
  if(result.metafieldsSet.userErrors.length)throw new Error("Could not update storefront tracking configuration.");
}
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
  try{await setStorefrontTracking(admin,true);}catch(error){await db.reelPixel.deleteMany({where:{shop}});throw error;}
}
export async function disablePixel(admin:Admin,shop:string){
  // Stop ingestion even if the remote pixel or cached storefront takes time to update.
  await db.reelPixel.deleteMany({where:{shop}});
  await setStorefrontTracking(admin,false);
  const existing=await gql<{webPixel:{id:string}|null}>(admin,"query ReelTapPixel{webPixel{id}}");
  if(existing.webPixel){
    const r=await gql<{webPixelDelete:{userErrors:{message:string}[]}}>(admin,"mutation DeletePixel($id:ID!){webPixelDelete(id:$id){userErrors{message}}}",{id:existing.webPixel.id});
    if(r.webPixelDelete.userErrors.length)throw new Error("Could not disable pixel.");
  }
  await db.reelPixel.deleteMany({where:{shop}});
}
const rate=createLimiter(600,60000);
export async function ingest(shop:string,key:string,data:unknown){
  if(!validShopDomain(shop)||! /^[a-f0-9]{64}$/.test(key))return 403;
  const pixel=await db.reelPixel.findUnique({where:{shop}});
  if(!pixel||!timingSafeEqual(Buffer.from(pixel.keyHash),Buffer.from(digest(key))))return 403;
  const event=normalizeEvent(data);if(!event)return 400;
  if(!rate(shop))return 429;
  if(event.kind==="experiment_exposure"||event.kind==="experiment_cart"){
    const experiment=experimentEvent(event.kind,event.id,event.widget);if(!experiment)return 400;
    const id=digest(shop+":experiment:"+experiment.widget+":"+experiment.session);
    await db.$transaction(async tx=>{await tx.reelExperiment.upsert({where:{id},create:{id,shop,widget:experiment.widget,variant:experiment.variant,converted:experiment.converted},update:{}});if(experiment.converted)await tx.reelExperiment.updateMany({where:{id,shop,variant:experiment.variant},data:{converted:true}});});
    return 204;
  }
  const id=digest(shop+":event:"+event.id+":"+event.kind+":"+event.video+":"+event.widget);
  await db.reelEvent.upsert({where:{id},create:{id,shop,video:event.video,widget:event.widget,kind:event.kind,amount:event.amount},update:{}});
  return 204;
}
type OrderPayload={id?:string|number;admin_graphql_api_id?:string;cancelled_at?:string|null;test?:boolean;financial_status?:string;line_items?:unknown;refunds?:unknown;currency?:string;updated_at?:string;created_at?:string};
const idFor=(p:OrderPayload)=>p.admin_graphql_api_id||String(p.id||"");
export async function recordPaid(shop:string,payload:OrderPayload){
  await reconcileOrder(shop,payload);
}
export async function reconcileOrder(shop:string,payload:OrderPayload){
  const id=idFor(payload);
  if(!id||payload.test||!Array.isArray(payload.line_items)||! /^[A-Z]{3}$/.test(payload.currency||""))return;
  if(!await db.session.findFirst({where:{shop,isOnline:false},select:{id:true}}))return;
  const lines=taggedLines(payload);
  const hash=orderHash(shop,id);
  await db.$transaction(async tx=>{
    const existing=await tx.reelOrder.findUnique({where:{id:hash}});
    if(!existing&&(!hasTaggedLine(payload)||!await tx.reelPixel.findUnique({where:{shop}})))return;
    if(!existing&&(!payload.created_at||!Number.isFinite(Date.parse(payload.created_at))||Date.parse(payload.created_at)<Date.now()-90*dayMs))return;
    const decision=snapshotDecision(payload,existing);
    if(decision==="ignore")return;
    const sourceUpdatedAt=new Date(payload.updated_at!);
    // The original attribution date must survive duplicate deliveries and order edits.
    const createdAt=existing?.createdAt||new Date();
    await tx.reelOrder.upsert({where:{id:hash},create:{id:hash,shop,sourceUpdatedAt,cancelled:decision==="cancel",createdAt},update:{sourceUpdatedAt,cancelled:decision==="cancel"}});
    await tx.reelSale.deleteMany({where:{orderId:hash}});
    if(decision==="replace"&&lines.length)await tx.reelSale.createMany({data:lines.map(line=>({...line,shop,orderId:hash,createdAt}))});
  });
}
export async function cancelOrder(shop:string,payload:OrderPayload){
  const id=idFor(payload);if(!id||payload.test)return;
  const hash=orderHash(shop,id);
  if(!hasTaggedLine(payload)&&!await db.reelOrder.findUnique({where:{id:hash}}))return;
  if(!await db.session.findFirst({where:{shop,isOnline:false},select:{id:true}}))return;
  await db.$transaction(async tx=>{
    if(dataAgreementRequired()&&!await tx.reelOrder.findUnique({where:{id:hash}})&&!await tx.reelPixel.findUnique({where:{shop}}))return;
    await tx.reelOrder.upsert({where:{id:hash},create:{id:hash,shop,cancelled:true},update:{cancelled:true}});
    await tx.reelSale.deleteMany({where:{orderId:hash}});
  });
}
export async function removeShopData(shop:string){
  await db.$transaction([db.reelSale.deleteMany({where:{shop}}),db.reelOrder.deleteMany({where:{shop}}),db.reelEvent.deleteMany({where:{shop}}),db.reelPixel.deleteMany({where:{shop}}),db.reelDataAgreement.deleteMany({where:{shop}}),db.reelUpload.deleteMany({where:{shop}}),db.reelSyncState.deleteMany({where:{shop}}),db.reelTikTok.deleteMany({where:{shop}}),db.reelOAuthState.deleteMany({where:{shop}}),db.reelPrivacyRequest.deleteMany({where:{shop}}),db.reelCampaign.deleteMany({where:{shop}}),db.reelIntake.deleteMany({where:{shop}}),db.reelSubmission.deleteMany({where:{shop}}),db.reelUsage.deleteMany({where:{shop}}),db.reelCreator.deleteMany({where:{shop}}),db.reelExperiment.deleteMany({where:{shop}}),db.reelOperation.deleteMany({where:{shop}}),db.reelWeeklyReport.deleteMany({where:{shop}}),db.reelCommissionSnapshot.deleteMany({where:{shop}}),db.reelOnboarding.deleteMany({where:{shop}}),db.session.deleteMany({where:{shop}})]);
}
export async function redactOrders(shop:string,ids:(string|number)[]){
  const hashes=ids.map(String).filter(id=>/^\d{1,30}$/.test(id)).map(id=>orderHash(shop,id));
  await db.$transaction(async tx=>{
    await tx.reelSale.deleteMany({where:{shop,orderId:{in:hashes}}});
    if(hashes.length){await tx.reelWeeklyReport.deleteMany({where:{shop}});await tx.reelCommissionSnapshot.deleteMany({where:{shop}});}
    for(const id of new Set(hashes))await tx.reelOrder.upsert({where:{id},create:{id,shop,redacted:true},update:{redacted:true}});
    const removed=new Set(hashes);
    const requests=await tx.reelPrivacyRequest.findMany({where:{shop,resolvedAt:null},select:{id:true,orderHashes:true}});
    for(const request of requests){
      const previous:unknown=JSON.parse(request.orderHashes);
      if(!Array.isArray(previous))continue;
      const kept=previous.filter(value=>typeof value==="string"&&!removed.has(value));
      if(kept.length!==previous.length)await tx.reelPrivacyRequest.update({where:{id:request.id},data:{orderHashes:JSON.stringify(kept)}});
    }
  });
}
export async function prune(){
  const before=new Date(Date.now()-90*dayMs);
  await db.$transaction([db.reelWeeklyReport.deleteMany({where:{startAt:{lt:before}}}),db.reelCommissionSnapshot.deleteMany({where:{startAt:{lt:before}}}),db.reelExperiment.deleteMany({where:{createdAt:{lt:before}}}),db.reelEvent.deleteMany({where:{createdAt:{lt:before}}}),db.reelSale.deleteMany({where:{createdAt:{lt:before}}}),db.reelOrder.deleteMany({where:{createdAt:{lt:before}}}),db.reelUpload.deleteMany({where:{expiresAt:{lt:new Date()},OR:[{fileId:null,state:{not:"creating"}},{state:"done"}]}}),db.reelOAuthState.deleteMany({where:{expiresAt:{lt:new Date()}}}),db.reelPrivacyRequest.deleteMany({where:{resolvedAt:{lt:before}}}),db.reelUsage.deleteMany({where:{month:{lt:new Date(Date.now()-180*dayMs).toISOString().slice(0,7)}}}),db.reelIntake.deleteMany({where:{expiresAt:{lt:new Date()}}}),db.reelSubmission.deleteMany({where:{createdAt:{lt:before},fileId:null,status:{in:["rejected","duplicate","abandoned","cleaned"]}}})]);
}
export async function report(shop:string,days:number,offset=0,end?:Date){
  const until=end??new Date(Date.now()-offset*dayMs),since=new Date(until.getTime()-days*dayMs);
  const [events,byVideo,sales,orders,byWidget,videoSales,widgetSales,productSales]=await Promise.all([
    db.reelEvent.groupBy({by:["kind"],where:{shop,createdAt:{gte:since,lt:until}},_sum:{amount:true}}),
    db.reelEvent.groupBy({by:["video","kind"],where:{shop,createdAt:{gte:since,lt:until}},_sum:{amount:true}}),
    db.reelSale.groupBy({by:["currency"],where:{shop,createdAt:{gte:since,lt:until}},_sum:{amountMicros:true,quantity:true}}),
    db.reelSale.findMany({where:{shop,createdAt:{gte:since,lt:until}},select:{orderId:true},distinct:["orderId"]}),
    db.reelEvent.groupBy({by:["widget","kind"],where:{shop,createdAt:{gte:since,lt:until}},_sum:{amount:true}}),
    db.reelSale.groupBy({by:["video","currency"],where:{shop,createdAt:{gte:since,lt:until}},_sum:{amountMicros:true,quantity:true}}),
    db.reelSale.groupBy({by:["widget","currency"],where:{shop,createdAt:{gte:since,lt:until}},_sum:{amountMicros:true,quantity:true}}),
    db.reelSale.groupBy({by:["productId","currency"],where:{shop,createdAt:{gte:since,lt:until},productId:{not:null}},_sum:{amountMicros:true,quantity:true}})
  ]);
  const counts=Object.fromEntries(events.map(e=>[e.kind,e._sum.amount||0]));
  const summarize=(rows:{video?:string;widget?:string;kind:string;_sum:{amount:number|null}}[],key:"video"|"widget",saleIds:string[])=>{
    const map=new Map<string,Record<string,number>>();
    for(const row of rows){const id=row[key]||"", item=map.get(id)||{};item[row.kind]=row._sum.amount||0;map.set(id,item);}
    for(const id of saleIds)if(!map.has(id))map.set(id,{});
    return [...map.entries()].map(([id,metrics])=>({id,metrics})).sort((a,b)=>(b.metrics.add_to_cart||0)-(a.metrics.add_to_cart||0)||(b.metrics.open||0)-(a.metrics.open||0)).slice(0,50);
  };
  return {counts,orders:orders.length,sales:sales.map(s=>({currency:s.currency,amount:Number(s._sum.amountMicros||0n)/1000000,quantity:s._sum.quantity||0})),videos:summarize(byVideo,"video",videoSales.map(s=>s.video)),widgets:summarize(byWidget,"widget",widgetSales.map(s=>s.widget)),videoSales:videoSales.map(s=>({id:s.video,currency:s.currency,amount:Number(s._sum.amountMicros||0n)/1000000,quantity:s._sum.quantity||0})),widgetSales:widgetSales.map(s=>({id:s.widget,currency:s.currency,amount:Number(s._sum.amountMicros||0n)/1000000,quantity:s._sum.quantity||0})),productSales:productSales.map(s=>({id:s.productId||"",currency:s.currency,amount:Number(s._sum.amountMicros||0n)/1000000,quantity:s._sum.quantity||0}))};
}

export async function experimentReport(shop:string,days:number){
  const createdAt={gte:new Date(Date.now()-days*dayMs)},where={shop,createdAt};
  const [exposed,converted]=await Promise.all([
    db.reelExperiment.groupBy({by:["widget","variant"],where,_count:{_all:true}}),
    db.reelExperiment.groupBy({by:["widget","variant"],where:{...where,converted:true},_count:{_all:true}})
  ]);
  const widgets=[...new Set(exposed.map(r=>r.widget))];
  return widgets.slice(0,100).map(widget=>{
    const arm=(variant:string)=>({sessions:exposed.find(r=>r.widget===widget&&r.variant===variant)?._count._all||0,converted:converted.find(r=>r.widget===widget&&r.variant===variant)?._count._all||0});
    const a=arm("a"),b=arm("b");return {widget,a,b,comparison:compareArms(a,b)};
  });
}
