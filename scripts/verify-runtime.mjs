const [address,expected]=process.argv.slice(2);
if(!address||!/^[a-f0-9]{40}$/.test(expected||"")){console.error("Usage: node scripts/verify-runtime.mjs https://your-app.example/healthz FULL_GIT_SHA");process.exit(2);}
try{
 const url=new URL(address);
 if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||url.pathname!=="/healthz")throw new Error("Supply an HTTPS healthz endpoint without credentials.");
 const response=await fetch(url,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
 if(!response.ok||(await response.text()).trim()!=="ok")throw new Error("Runtime health check failed.");
 const revision=response.headers.get("X-ReelTap-Revision");
 if(revision!==expected)throw new Error(revision&&/^[a-f0-9]{40}$/.test(revision)?"Runtime revision does not match the expected commit.":"Runtime revision is not reported.");
 console.log("PASS runtime health and exact build revision.");
}catch(error){console.error(error instanceof Error?error.message:"Runtime verification failed.");process.exitCode=1;}
