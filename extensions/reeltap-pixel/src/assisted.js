export const assistKey="reeltap:assist:v1";
export function matchedAssist(raw,lines,now){
  let click;try{click=JSON.parse(raw||"null");}catch{return null;}
  if(!click||!/^gid:\/\/shopify\/Product\/\d+$/.test(click.product||"")||!/^(shopify|instagram|tiktok)-[a-f0-9]{32}$/.test(click.video||"")||!/^[A-Za-z0-9_-]{1,120}$/.test(click.widget||"")||!Number.isFinite(click.at)||click.at>now||now-click.at>30*60*1000||!Array.isArray(lines)||!lines.length)return null;
  // Only count when line properties are available and no line is already directly attributed.
  if(lines.some(line=>!Array.isArray(line?.properties)||line.properties.some(p=>p?.key==="_reeltap_video")))return null;
  const matched=lines.some(line=>{const id=line?.variant?.product?.id;return typeof id==="string"&&(id===click.product||"gid://shopify/Product/"+id===click.product);});
  return matched?{video:click.video,widget:click.widget}:null;
}
