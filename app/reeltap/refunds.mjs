export function minorMicros(value){
  if(typeof value!=="string"&&typeof value!=="number")return null;
  const text=String(value);
  if(!/^\d{1,12}(?:\.\d{1,6})?$/.test(text))return null;
  const [whole,frac=""]=text.split(".");
  return BigInt(whole)*1000000n+BigInt(frac.padEnd(6,"0"));
}
function id(value){
  if(typeof value==="number"&&!Number.isSafeInteger(value))return "";
  const s=String(value||"");return /^\d{1,30}$/.test(s)?s:"";
}
// Uses refund merchandise subtotals, not actual payment transfers. Never adds
// shipping, tax, duties or refund adjustments to a specific product.
export function refundLineAmounts(order){
  const lines=new Map(),seen=new Set();
  if(!Array.isArray(order?.refunds))return lines;
  for(const refund of order.refunds){
    if(!Array.isArray(refund?.refund_line_items))continue;
    for(const item of refund.refund_line_items){
      const line=id(item?.line_item_id),key=id(item?.id);
      if(!line||!key||seen.has(key))continue;
      seen.add(key);
      const money=item.subtotal_set?.shop_money;
      if(money?.currency_code&&money.currency_code!==order.currency)continue;
      const amount=minorMicros(money?.amount??item.subtotal);
      if(amount===null)continue;
      lines.set(line,(lines.get(line)||0n)+amount);
    }
  }
  return lines;
}
export function adjustMerchandise(retained,originalDiscounted,explicitRefund){
  if(typeof retained!=="bigint"||typeof originalDiscounted!=="bigint"||typeof explicitRefund!=="bigint"||explicitRefund<0n)return retained;
  const remaining=originalDiscounted>explicitRefund?originalDiscounted-explicitRefund:0n;
  // Current quantities may already account for the refund. Take the lower
  // estimate rather than subtracting the same refund twice.
  return retained<remaining?retained:remaining;
}
export function refundLineKey(value){return id(value);}
