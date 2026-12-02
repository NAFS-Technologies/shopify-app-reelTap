export function closedWeek(now=new Date()){
 const end=new Date(now);
 if(!Number.isFinite(end.getTime()))throw new Error("Invalid reporting date");
 end.setUTCHours(0,0,0,0);end.setUTCDate(end.getUTCDate()-((end.getUTCDay()+6)%7));
 const start=new Date(end.getTime()-7*86400000);
 return {week:start.toISOString().slice(0,10),start,end};
}
