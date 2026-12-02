import {gql,type Admin} from "./shopify-content.server";
type Subscription={billingPeriod:string;cancelAtEndOfCycle:boolean;trialEndsAt:string|null;items:{handle:string|null;description:string|null}[]};
export async function getPricing(admin:Admin){
  const enabled=process.env.REELTAP_PRICING_ENABLED==="true";
  const handle=process.env.REELTAP_APP_HANDLE||"";
  if(!enabled||!handle)return {url:null,status:"development" as const,subscription:null};
  const {shop}=await gql<{shop:{id:string;myshopifyDomain:string}}>(admin,"query ReelTapShop{shop{id myshopifyDomain}}");
  const url="https://admin.shopify.com/store/"+encodeURIComponent(shop.myshopifyDomain.replace(/\.myshopify\.com$/,""))+"/charges/"+encodeURIComponent(handle)+"/pricing_plans";
  const org=process.env.SHOPIFY_PARTNER_ORG_ID||"",appId=process.env.SHOPIFY_APP_GID||"",secret=process.env.SHOPIFY_PARTNER_API_ACCESS_TOKEN||"";
  if(!/^\d+$/.test(org)||!/^gid:\/\/shopify\/App\/\d+$/.test(appId)||!secret)return {url,status:"unconfigured" as const,subscription:null};
  try{
    const res=await fetch("https://partners.shopify.com/"+org+"/api/2026-07/graphql.json",{method:"POST",headers:{"Content-Type":"application/json","X-Shopify-Access-Token":secret},body:JSON.stringify({query:"query ReelTapSubscription($appId:ID!,$shopId:ID!){activeSubscription(appId:$appId,shopId:$shopId){billingPeriod cancelAtEndOfCycle trialEndsAt items{handle description}}}",variables:{appId,shopId:shop.id}}),signal:AbortSignal.timeout(10000),redirect:"error"});
    const r=await res.json() as {data?:{activeSubscription:Subscription|null};errors?:unknown[]};
    if(!res.ok||r.errors?.length||!r.data)return {url,status:"unavailable" as const,subscription:null};
    return {url,status:r.data.activeSubscription?"active" as const:"none" as const,subscription:r.data.activeSubscription};
  }catch{return {url,status:"unavailable" as const,subscription:null};}
}
