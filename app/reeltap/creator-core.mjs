export function normalizeCreatorTerms(name,percent,reference,approved){
  const n=String(name||"").trim().replace(/\s+/g," "),r=String(reference||"").trim();
  if(!n||n.length>120||/[\u0000-\u001f\u007f]/.test(n)||r.length>200||/[\u0000-\u001f\u007f]/.test(r))throw new Error("Enter a creator name and optional agreement reference.");
  if(!/^\d{1,3}(?:\.\d{1,2})?$/.test(String(percent)))throw new Error("Enter a percentage from 0 to 100, with up to two decimals.");
  const bps=Math.round(Number(percent)*100);
  if(!Number.isSafeInteger(bps)||bps<0||bps>10000)throw new Error("Commission rate must be 0–100%.");
  if(approved&&!r)throw new Error("Record an agreement reference before marking terms approved.");
  return {name:n,rateBps:bps,reference:r,approved:Boolean(approved)};
}
export function commissionMicros(amount,rateBps){
  if(typeof amount!=="bigint"||amount<0n||!Number.isInteger(rateBps)||rateBps<0||rateBps>10000)throw new Error("Invalid commission estimate.");
  return (amount*BigInt(rateBps)+5000n)/10000n;
}
