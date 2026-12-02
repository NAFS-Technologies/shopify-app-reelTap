import db from "../db.server";
import {getPricing,enforcementEnabled} from "./pricing.server";
import type {Admin} from "./shopify-content.server";
import {parsePlanLimits,effectiveLimits,utcMonth,validUsage,operations} from "./quota.mjs";
type Limits=Record<string,number|null>;
async function limitsFor(admin:Admin,shop:string):Promise<Limits|null>{
  const plans=parsePlanLimits(process.env.REELTAP_PLAN_LIMITS_JSON);
  if(!plans)return null;
  if(!enforcementEnabled())throw new Error("Plan limits require subscription enforcement.");
  const pricing=await getPricing(admin,shop);
  if(pricing.status!=="active")throw new Error("Cannot verify your subscription usage allowance.");
  return effectiveLimits(plans,pricing.subscription?.items.flatMap(i=>i.handle?[i.handle]:[])||[]);
}
export async function reserveUsage(admin:Admin,shop:string,kind:string,amount=1){
  if(!validUsage(kind,amount))throw new Error("Invalid usage request.");
  const limits=await limitsFor(admin,shop);if(!limits)return;
  const month=utcMonth(),max=limits[kind];
  if(max!==null&&amount>max)throw new Error("Your plan's monthly "+kind+" allowance is exhausted.");
  // A conditional increment, not a read-then-write, enforces the limit even under concurrent requests.
  await db.$transaction(async tx=>{
    const where={shop_month_kind:{shop,month,kind}};
    await tx.reelUsage.upsert({where,create:{shop,month,kind,count:0},update:{}});
    const changed=await tx.reelUsage.updateMany({where:{shop,month,kind,...(max===null?{}:{count:{lte:max-amount}})},data:{count:{increment:amount}}});
    if(changed.count!==1)throw new Error("Your plan's monthly "+kind+" allowance is exhausted.");
  });
}
export async function usageReport(admin:Admin,shop:string){
  const month=utcMonth(),configured=Boolean(process.env.REELTAP_PLAN_LIMITS_JSON?.trim());
  if(!configured)return {month,configured,available:true,rows:[] as {kind:string;used:number;limit:number|null}[]};
  try{const limits=await limitsFor(admin,shop);const rows=await db.reelUsage.findMany({where:{shop,month}});return {month,configured,available:true,rows:operations.map(kind=>({kind,used:rows.find(r=>r.kind===kind)?.count||0,limit:limits?.[kind]??null}))};}
  catch{return {month,configured,available:false,rows:[]};}
}
