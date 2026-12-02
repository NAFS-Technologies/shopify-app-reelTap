export function embedHealth(status,body,platform){
  if(status===404||status===410)return "provider_unavailable";
  if(status>=200&&status<300&&typeof body?.html==="string"&&body.html.length>0&&typeof body?.provider_name==="string"&&body.provider_name.toLowerCase()===platform)return "embed_available";
  return "unverified";
}
export function healthDue(last,now=Date.now()){
  const time=Date.parse(last||"");return !Number.isFinite(time)||time>now||now-time>=24*3600000;
}
