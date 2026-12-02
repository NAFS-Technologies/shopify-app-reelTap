export function productFeedHandle(id){
  const match=typeof id==="string"&&id.match(/^gid:\/\/shopify\/Product\/(\d{1,30})$/);
  if(!match)throw new Error("Invalid product reference.");
  return "product-"+match[1];
}
export function mergeProductFeed(previous,id,include,limit=50){
  if(!/^gid:\/\/shopify\/Metaobject\/\d{1,30}$/.test(id)||!Number.isInteger(limit)||limit<1||limit>50)throw new Error("Invalid video reference or feed limit.");
  const values=Array.isArray(previous)?previous.filter(v=>typeof v==="string"&&/^gid:\/\/shopify\/Metaobject\/\d{1,30}$/.test(v)&&v!==id):[];
  if(include)values.push(id);
  // Highest Shopify resource IDs first. Stable selection during paginated backfill.
  return [...new Set(values)].sort((a,b)=>{const x=BigInt(a.split("/").pop()),y=BigInt(b.split("/").pop());return x>y?-1:x<y?1:0;}).slice(0,limit);
}
