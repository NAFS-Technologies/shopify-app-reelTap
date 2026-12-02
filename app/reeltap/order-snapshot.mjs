// Keep order reporting on the original paid date. Never apply a stale update.
export function snapshotDecision(payload,existing,now=Date.now()){
  if(!payload||payload.test||!Array.isArray(payload.line_items))return "ignore";
  const updated=Date.parse(payload.updated_at||"");
  if(!Number.isFinite(updated)||updated>now+5*60*1000)return "ignore";
  if(existing?.redacted||existing?.cancelled)return "ignore";
  if(existing?.sourceUpdatedAt&&updated<=new Date(existing.sourceUpdatedAt).getTime())return "ignore";
  if(payload.cancelled_at||payload.financial_status==="voided")return "cancel";
  if(payload.financial_status==="refunded")return existing?"clear":"ignore";
  // A paid order can later become partially refunded or have a balance due after an edit.
  // Do not create attribution for an order that has never been paid.
  if(payload.financial_status==="paid"||(existing&&["partially_refunded","partially_paid","pending"].includes(payload.financial_status)))return "replace";
  return "ignore";
}
// Shopify discounts apply to original line quantities, including removed units.
// Pro-rate them using integer micros and round to the nearest micro.
// This is merchandise value, not cash collected or a refund transaction ledger.
export function retainedAmount(price,discount,original,retained){
  if(typeof price!=="bigint"||typeof discount!=="bigint"||price<0n||discount<0n||!Number.isSafeInteger(original)||original<1||original>10000||!Number.isSafeInteger(retained)||retained<0||retained>original)return null;
  const total=price*BigInt(original);
  const discounted=total>discount?total-discount:0n;
  return (discounted*BigInt(retained)+BigInt(original)/2n)/BigInt(original);
}
