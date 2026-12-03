// Convert a shop-local wall time to a UTC instant, without using the browser or server zone.
export function isTimeZone(zone){
 if(typeof zone!=="string"||!zone)return false;
 try{new Intl.DateTimeFormat("en",{timeZone:zone});return true;}catch{return false;}
}
function wallParts(value,zone){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date(value));
 return Object.fromEntries(parts.map(p=>[p.type,p.value]));
}
export function localDay(value,zone){
 const p=wallParts(value,zone);
 return p.year+"-"+p.month+"-"+p.day;
}
export function scheduleInstant(value,zone){
 if(!value)return "";
 if(!isTimeZone(zone))throw new Error("Store time zone is unavailable. Refresh the page.");
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw new Error("Choose a valid date and time.");
 const naive=Date.parse(value+":00Z");
 if(!Number.isFinite(naive)||new Date(naive).toISOString().slice(0,16)!==value)throw new Error("Choose a valid date and time.");
 const candidates=new Set();
 // Offset samples on either side of a daylight-saving transition, including fractional offsets.
 for(let h=-48;h<=48;h+=6){
  const sample=naive+h*3600000,p=wallParts(sample,zone);
  const local=Date.parse(p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute+":"+p.second+"Z");
  const candidate=naive-(local-sample),q=wallParts(candidate,zone);
  if(q.year+"-"+q.month+"-"+q.day+"T"+q.hour+":"+q.minute===value&&q.second==="00")candidates.add(candidate);
 }
 if(candidates.size===0)throw new Error("This local time does not exist because of a clock change. Choose another time.");
 if(candidates.size>1)throw new Error("This local time occurs twice because of a clock change. Choose an unambiguous time.");
 return new Date([...candidates][0]).toISOString();
}
