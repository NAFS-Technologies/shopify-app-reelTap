import {gql,type Admin} from "./shopify-content.server";
import {searchTerms,rankProducts} from "./suggest.mjs";
import {shopifyQuoted} from "./library.mjs";
type Product={id:string;title:string;vendor:string;featuredImage?:{url:string}|null;variants:{nodes:{sku:string|null}[]}};
export async function suggestProducts(admin:Admin,text:string){
  const terms=searchTerms(text.slice(0,8000));
  if(!terms.length)return [];
  // Query a bounded candidate set, then rank locally. No external AI service.
  const query="status:active AND ("+terms.map(t=>"(title:"+shopifyQuoted(t)+" OR sku:"+shopifyQuoted(t)+" OR vendor:"+shopifyQuoted(t)+")").join(" OR ")+")";
  const r=await gql<{products:{nodes:Product[]}}>(admin,"query ReelTapSuggestions($q:String!){products(first:60,query:$q){nodes{id title vendor featuredImage{url} variants(first:20){nodes{sku}}}}}",{q:query});
  return rankProducts(text,r.products.nodes.map(p=>({id:p.id,title:p.title,vendor:p.vendor,cover:p.featuredImage?.url||"",skus:p.variants.nodes.flatMap(v=>v.sku?[v.sku]:[])})));
}
