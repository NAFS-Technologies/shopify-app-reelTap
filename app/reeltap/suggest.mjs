const stop=new Set(["the","and","for","with","this","that","from","your","our","shop","reel","video","new","now","love","best","today","use","using","routine","look","you","are","have","get","off"]);
export function words(value){return (String(value||"").normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}-]*/gu)||[]).filter(w=>w.length>=2&&!stop.has(w));}
export function searchTerms(text){return [...new Set(words(text))].filter(w=>w.length>=3).slice(0,12);}
export function rankProducts(text,products){
  const tokens=new Set(words(text)), normalized=words(text).join(" "), compact=normalized.replaceAll(" ","");
  return products.map(p=>{
    const title=words(p.title),vendor=words(p.vendor),titleMatches=title.filter(w=>tokens.has(w)).length;
    const exact=title.length>1&&(" "+normalized+" ").includes(" "+title.join(" ")+" ");
    const sku=(p.skus||[]).find(s=>{const clean=words(s).join("");return clean.length>=4&&compact.includes(clean);});
    const brand=vendor.length>0&&vendor.every(w=>tokens.has(w));
    const score=(exact?65:0)+(sku?70:0)+(title.length?Math.round(40*titleMatches/title.length):0)+(brand?10:0);
    return {...p,score,reason:sku?"SKU reference":exact?"Product name":brand&&titleMatches?"Brand and title match":"Title keywords"};
  }).filter(p=>p.score>=25).sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title)).slice(0,10);
}
