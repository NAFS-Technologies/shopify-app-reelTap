// Bounded, process-local counters for the documented single-instance runtime.
// Reject new keys rather than evicting an active bucket under a flood.
export function createLimiter(limit,windowMs,maxKeys=10000){
  const entries=new Map();let window=-1;
  return (key,now=Date.now())=>{
    const tick=Math.floor(now/windowMs);
    if(tick!==window){entries.clear();window=tick;}
    if(!entries.has(key)&&entries.size>=maxKeys)return false;
    const count=(entries.get(key)||0)+1;
    if(count>limit)return false;
    entries.set(key,count);return true;
  };
}
export function validPublicToken(value){return typeof value==="string"&&/^[A-Za-z0-9_-]{43}$/.test(value);}
export function validShopDomain(value){return typeof value==="string"&&/^[a-z0-9][a-z0-9-]{0,62}\.myshopify\.com$/.test(value);}
