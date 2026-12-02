import {gql,type Admin} from "./shopify-content.server";
import {subscriptionDecision,subscriptionMessage} from "./entitlement.mjs";

type Subscription={billingPeriod:string;cancelAtEndOfCycle:boolean;trialEndsAt:string|null;items:{handle:string|null;description:string|null}[]};
type Pricing={url:string|null;status:"development"|"unconfigured"|"unavailable"|"none"|"active";subscription:Subscription|null};
export const enforcementEnabled=()=>process.env.REELTAP_ENFORCE_SUBSCRIPTION==="true";
const cache=new Map<string,{until:number;value:Pricing}>();
const inflight=new Map<string,Promise<Pricing>>();
let nextRequestAt=0;
const RATE_INTERVAL=300;
async function partnerSlot(){
  const start=Math.max(Date.now(),nextRequestAt);
  if(start-Date.now()>5000)throw new Error("Pricing temporarily busy.");
  nextRequestAt=start+RATE_INTERVAL;
  if(start>Date.now())await new Promise(resolve=>setTimeout(resolve,start-Date.now()));
}
async function lookup(admin:Admin):Promise<Pricing>{
  const enabled=process.env.REELTAP_PRICING_ENABLED==="true";
  const handle=process.env.REELTAP_APP_HANDLE||"";
  if(!enabled)return {url:null,status:enforcementEnabled()?"unconfigured":"development",subscription:null};
  if(!/^[a-z0-9][a-z0-9-]{0,79}$/.test(handle))return {url:null,status:"unconfigured",subscription:null};
  let url:string|null=null;
  try{
    const {shop}=await gql<{shop:{id:string;myshopifyDomain:string}}>(admin,"query ReelTapShop{shop{id myshopifyDomain}}");
    url="https://admin.shopify.com/store/"+encodeURIComponent(shop.myshopifyDomain.replace(/\.myshopify\.com$/,""))+"/charges/"+encodeURIComponent(handle)+"/pricing_plans";
    const org=process.env.SHOPIFY_PARTNER_ORG_ID||"",appId=process.env.SHOPIFY_APP_GID||"",secret=process.env.SHOPIFY_PARTNER_API_ACCESS_TOKEN||"";
    if(!/^\d+$/.test(org)||!/^gid:\/\/shopify\/App\/\d+$/.test(appId)||!secret)return {url,status:"unconfigured",subscription:null};
    await partnerSlot();
    const res=await fetch("https://partners.shopify.com/"+org+"/api/2026-07/graphql.json",{method:"POST",headers:{"Content-Type":"application/json","X-Shopify-Access-Token":secret},body:JSON.stringify({query:"query ReelTapSubscription($appId:ID!,$shopId:ID!){activeSubscription(appId:$appId,shopId:$shopId){billingPeriod cancelAtEndOfCycle trialEndsAt items{handle description}}}",variables:{appId,shopId:shop.id}}),signal:AbortSignal.timeout(10000),redirect:"error"});
    const r=await res.json() as {data?:{activeSubscription?:Subscription|null};errors?:unknown[]};
    if(!res.ok||r.errors?.length||!r.data||r.data.activeSubscription===undefined)return {url,status:"unavailable",subscription:null};
    const subscription=r.data.activeSubscription;
    if(subscription===null)return {url,status:"none",subscription:null};
    if(!Array.isArray(subscription.items)||typeof subscription.billingPeriod!=="string")return {url,status:"unavailable",subscription:null};
    return {url,status:"active",subscription};
  }catch{return {url,status:"unavailable",subscription:null};}
}
export async function getPricing(admin:Admin,shop?:string,force=false):Promise<Pricing>{
  if(!shop||process.env.REELTAP_PRICING_ENABLED!=="true")return lookup(admin);
  if(!force){
    const previous=cache.get(shop);
    if(previous&&previous.until>Date.now())return previous.value;
  }
  const pending=inflight.get(shop);
  if(pending)return pending;
  const request=lookup(admin).then(value=>{
    if(value.status==="active"){
      if(cache.size>=1000){for(const [key,item] of cache){if(item.until<=Date.now())cache.delete(key);}if(cache.size>=1000){const first=cache.keys().next().value;if(first)cache.delete(first);}}
      cache.set(shop,{until:Date.now()+5*60000,value});
    }else cache.delete(shop);
    return value;
  }).finally(()=>inflight.delete(shop));
  inflight.set(shop,request);
  return request;
}
export async function requireActivePlan(admin:Admin,shop:string){
  if(!enforcementEnabled())return;
  const pricing=await getPricing(admin,shop);
  const decision=subscriptionDecision(true,pricing.status);
  if(decision!=="allow")throw new Error(subscriptionMessage(decision));
}
