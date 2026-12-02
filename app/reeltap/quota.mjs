export const operations=["imports","syncs","widgets","ugcUploads","aiRequests"];
export function parsePlanLimits(raw){
  if(!raw?.trim())return null;
  const data=JSON.parse(raw);
  if(!data||typeof data!=="object"||Array.isArray(data)||!Object.keys(data).length||Object.keys(data).length>100)throw new Error("Invalid plan quota configuration.");
  const plans=Object.create(null);
  for(const [handle,limits] of Object.entries(data)){
    if(!/^[a-zA-Z0-9_-]{1,100}$/.test(handle)||!limits||typeof limits!=="object"||Array.isArray(limits))throw new Error("Invalid plan quota configuration.");
    const row=Object.create(null);
    for(const kind of operations){const n=limits[kind];if(n!==null&&(!Number.isInteger(n)||n<0||n>10000000))throw new Error("Every plan quota must be a nonnegative integer or null (unlimited).");row[kind]=n;}
    if(Object.keys(limits).some(k=>!operations.includes(k)))throw new Error("Unknown quota category.");
    plans[handle]=row;
  }
  return plans;
}
export function effectiveLimits(plans,handles){
  if(!plans)return null;
  const matches=[...new Set(handles)].filter(h=>Object.hasOwn(plans,h)).map(h=>plans[h]);
  if(!matches.length)throw new Error("No usage limits are configured for your current plan. Contact support.");
  return Object.fromEntries(operations.map(k=>[k,matches.some(p=>p[k]===null)?null:Math.max(...matches.map(p=>p[k]))]));
}
export function utcMonth(now=new Date()){return now.toISOString().slice(0,7);}
export function validUsage(kind,amount){return operations.includes(kind)&&Number.isSafeInteger(amount)&&amount>=1&&amount<=200;}
