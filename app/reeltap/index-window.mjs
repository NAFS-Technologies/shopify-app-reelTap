export function indexWindowQuery(since,until){
  const end=new Date(until).toISOString(),start=since?new Date(new Date(since).getTime()-60000).toISOString():null;
  if(start&&Date.parse(start)>Date.parse(end))throw new Error("Invalid index window.");
  return (start?"updated_at:>='"+start+"' AND ":"")+"updated_at:<='"+end+"'";
}
