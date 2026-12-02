export function normalizeRule(kind,value){
  if(!["manual","latest","label","product","trending"].includes(kind))throw new Error("Unknown playlist rule.");
  const term=String(value||"").trim();
  if(kind==="label"&&(!term||term.length>80))throw new Error("Enter a collection label.");
  if(kind==="product"&&!/^gid:\/\/shopify\/Product\/\d+$/.test(term))throw new Error("Choose a product.");
  return {kind,value:kind==="label"||kind==="product"?term:""};
}
export function smartSelect(videos,rule,engagement={}){
  const filtered=videos.filter(v=>v.published&&(rule.kind!=="label"||v.playlist.toLowerCase()===rule.value.toLowerCase())&&(rule.kind!=="product"||v.products.includes(rule.value)));
  filtered.sort((a,b)=>{
    if(rule.kind==="trending"){
      const difference=(engagement[b.handle]||0)-(engagement[a.handle]||0);
      if(difference)return difference;
    }
    return String(b.importedAt||"").localeCompare(String(a.importedAt||""))||b.id.localeCompare(a.id,undefined,{numeric:true});
  });
  return filtered.slice(0,25).map(v=>v.id);
}
