import {readFileSync,existsSync} from "node:fs";
import {resolve} from "node:path";
const required=["SHOPIFY_API_KEY","SHOPIFY_API_SECRET","SHOPIFY_APP_URL","DATABASE_URL","REELTAP_SYNC_SECRET"];
const errors=[],warnings=[];
const present=name=>Boolean(process.env[name]?.trim());
for(const name of required)if(!present(name))errors.push(name+" is missing");
try{const url=new URL(process.env.SHOPIFY_APP_URL||"");if(url.protocol!=="https:"||url.username||url.password)errors.push("SHOPIFY_APP_URL must be an HTTPS URL without credentials");}catch{errors.push("SHOPIFY_APP_URL is not a valid URL");}
if(!/^file:\/[^/]/.test(process.env.DATABASE_URL||""))errors.push("Production DATABASE_URL must use an absolute persistent SQLite file path");
if((process.env.REELTAP_SYNC_SECRET||"").length<32)errors.push("REELTAP_SYNC_SECRET must have at least 32 characters");
const config=readFileSync(resolve("shopify.app.toml"),"utf8");
const client=config.match(/^client_id\s*=\s*"([^"]*)"/m)?.[1];
if(!client)errors.push("Shopify app client_id is not linked");
else if(present("SHOPIFY_API_KEY")&&client!==process.env.SHOPIFY_API_KEY)errors.push("Shopify client_id does not match the runtime key");
if(!existsSync("package-lock.json"))warnings.push("Generate and commit a lockfile after the first successful online install");
const providers=[
  ["Instagram",["META_IG_ID","META_ACCESS_TOKEN","META_GRAPH_VERSION"]],
  ["TikTok",["TIKTOK_CLIENT_KEY","TIKTOK_CLIENT_SECRET","REELTAP_TOKEN_KEY"]],
];
for(const [label,keys] of providers){
  if(keys.every(present))continue;
  if(keys.some(present))errors.push(label+" configuration is incomplete");
  else warnings.push(label+" automatic sync disabled; manual public URL imports remain available");
}
if(present("REELTAP_TOKEN_KEY")&&!/^[a-f0-9]{64}$/i.test(process.env.REELTAP_TOKEN_KEY))errors.push("REELTAP_TOKEN_KEY must contain 64 hexadecimal characters");
if(process.env.REELTAP_ENFORCE_SUBSCRIPTION==="true"||process.env.REELTAP_PRICING_ENABLED==="true"){
  if(process.env.REELTAP_PRICING_ENABLED!=="true")errors.push("Enable pricing before enforcing subscriptions");
  for(const name of ["REELTAP_APP_HANDLE","SHOPIFY_PARTNER_ORG_ID","SHOPIFY_APP_GID","SHOPIFY_PARTNER_API_ACCESS_TOKEN"])if(!present(name))errors.push(name+" is missing");
}else warnings.push("Shopify App Pricing is disabled");
for(const warning of warnings)console.warn("WARN "+warning);
for(const error of errors)console.error("BLOCK "+error);
console.log(errors.length?errors.length+" configuration blockers. No secret values printed.":"Required runtime settings present. Live provider approvals, CI and acceptance tests still required.");
process.exitCode=errors.length?1:0;
