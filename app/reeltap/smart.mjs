export function normalizeRule(kind,value){
  if(!["manual","latest","label","product","trending","creator","best_selling","collection"].includes(kind))throw new Error("Unknown playlist rule.");
  const term=String(value||"").trim();
  if(["label","creator"].includes(kind)&&(!term||term.length>80))throw new Error("Enter a collection label.");
  if(kind==="product"&&!/^gid:\/\/shopify\/Product\/\d+$/.test(term))throw new Error("Choose a product.");
  if(kind==="collection"&&!/^gid:\/\/shopify\/Collection\/\d+$/.test(term))throw new Error("Choose a Shopify collection.");
  return {kind,value:["label","creator","product","collection"].includes(kind)?term:""};
}
export function smartSelect(videos,rule,engagement={},members=[]){
  const collection=new Set(members);
  const filtered=videos.filter(v=>v.published&&(rule.kind!=="label"||v.playlist.toLowerCase()===rule.value.toLowerCase())&&(rule.kind!=="product"||v.products.includes(rule.value))&&(rule.kind!=="creator"||(v.creator||"").toLowerCase()===rule.value.toLowerCase())&&(rule.kind!=="collection"||v.products.some(id=>collection.has(id))));
  filtered.sort((a,b)=>{
    if(rule.kind==="trending"||rule.kind==="best_selling"){
      const difference=(engagement[b.handle]||0)-(engagement[a.handle]||0);
      if(difference)return difference;
    }
    return String(b.importedAt||"").localeCompare(String(a.importedAt||""))||b.id.localeCompare(a.id,undefined,{numeric:true});
  });
  return filtered.slice(0,25).map(v=>v.id);
}
