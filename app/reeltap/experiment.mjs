export function experimentEvent(kind,id,widget){
  if(!["experiment_exposure","experiment_cart"].includes(kind)||typeof id!=="string"||!/^exp:[a-f0-9-]{36}$/.test(id)||typeof widget!=="string")return null;
  const match=widget.match(/^([A-Za-z0-9_-]{1,117})-([ab])$/);
  return match?{session:id.slice(4),widget:match[1],variant:match[2],converted:kind==="experiment_cart"}:null;
}
export function wilson(success,total,z=1.96){
  if(!Number.isSafeInteger(success)||!Number.isSafeInteger(total)||total<1||success<0||success>total)return null;
  const p=success/total,d=1+z*z/total,center=(p+z*z/(2*total))/d,half=z*Math.sqrt(p*(1-p)/total+z*z/(4*total*total))/d;
  return {rate:p,low:Math.max(0,center-half),high:Math.min(1,center+half)};
}
export function compareArms(a,b){
  const A=wilson(a.converted,a.sessions),B=wilson(b.converted,b.sessions);
  if(!A||!B)return null;
  const difference=B.rate-A.rate;
  const low=Math.max(-1,difference-Math.hypot(B.rate-B.low,A.high-A.rate));
  const high=Math.min(1,difference+Math.hypot(B.high-B.rate,A.rate-A.low));
  const sum=a.sessions+b.sessions,imbalance=Math.abs(a.sessions-b.sessions)/Math.sqrt(sum)>3.29;
  const enough=[a,b].every(r=>r.sessions>=200&&r.converted>=5&&r.sessions-r.converted>=5);
  return {A,B,difference,low,high,imbalance,enough,inconclusive:!enough||imbalance||(low<=0&&high>=0)};
}
