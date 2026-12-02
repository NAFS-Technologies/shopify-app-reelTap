// Run as a managed cron, with secrets injected via its environment.
const base=process.env.SHOPIFY_APP_URL,secret=process.env.REELTAP_SYNC_SECRET;
if(!base||!secret||secret.length<32)throw new Error("Configure app URL and scheduler secret");
let after="",failures=0;
for(let page=0;page<100;page++){
  const url=new URL("/internal/reeltap-sync",base);
  if(after)url.searchParams.set("after",after);
  const response=await fetch(url,{method:"POST",headers:{Authorization:"Bearer "+secret},signal:AbortSignal.timeout(15*60*1000)});
  if(!response.ok)throw new Error("Sync endpoint returned "+response.status);
  const result=await response.json();
  failures+=result.results.filter(row=>row.error||row.failed>0).length;
  console.log("Processed shop batch:",result.results.length,"with issues:",failures);
  if(!result.nextShop)break;
  after=result.nextShop;
  if(page===99)throw new Error("Scheduler page cap reached");
}

if(failures)process.exitCode=1;
