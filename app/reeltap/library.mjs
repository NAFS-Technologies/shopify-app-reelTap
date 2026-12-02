export function searchValue(value){
  return String(value||"").normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,100);
}
export function shopifyQuoted(value){
  return '"'+searchValue(value).replace(/\\/g,"\\\\").replace(/"/g,'\\"')+'"';
}
export function libraryQuery(value){
  const q=searchValue(value);
  return q?"display_name:"+shopifyQuoted(q):null;
}
export function matchesVideo(video,status,platform){
  return (status==="all"||(status==="published"&&video.published)||(status==="draft"&&!video.published))&&(platform==="all"||video.platform===platform);
}
export function safeVideoHandles(input){
  if(!Array.isArray(input)||!input.length||input.length>25||input.some(x=>typeof x!=="string"||!/^(instagram|tiktok|shopify)-[a-f0-9]{32}$/.test(x)))throw new Error("Select 1–25 valid videos.");
  return [...new Set(input)];
}
export function safeCover(value){
  if(typeof value!=="string"||value.length>4096)return "";
  try{
    const u=new URL(value),h=u.hostname.toLowerCase();
    if(u.protocol!=="https:"||u.username||u.password||u.port)return "";
    return ["cdn.shopify.com","shopifycdn.net","cdninstagram.com","fbcdn.net","tiktokcdn.com","tiktokcdn-us.com","tiktokcdn-eu.com","tiktokcdn.net"].some(s=>h===s||h.endsWith("."+s))?u.href:"";
  }catch{return "";}
}
export function validSchedule(start,end,now=Date.now()){
  const parse=v=>{if(!v)return null;if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v)||!Number.isFinite(Date.parse(v)))throw new Error("Use a valid UTC date and time.");return new Date(v).toISOString();};
  const a=parse(start),b=parse(end);
  if(a&&b&&Date.parse(b)<=Date.parse(a))throw new Error("End must follow start.");
  if(b&&Date.parse(b)<=now)throw new Error("End must be in the future.");
  return {start:a,end:b};
}
