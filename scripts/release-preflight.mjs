import {readFileSync,existsSync} from "node:fs";
import {resolve} from "node:path";
import {parsePlanLimits} from "../app/reeltap/quota.mjs";
const required=["SHOPIFY_API_KEY","SHOPIFY_API_SECRET","SHOPIFY_APP_URL","DATABASE_URL","REELTAP_SYNC_SECRET"];
const errors=[],warnings=[];
const present=name=>Boolean(process.env[name]?.trim());
for(const name of required)if(!present(name))errors.push(name+" is missing");
try{const url=new URL(process.env.SHOPIFY_APP_URL||"");if(url.protocol!=="https:"||url.username||url.password)errors.push("SHOPIFY_APP_URL must be an HTTPS URL without credentials");}catch{errors.push("SHOPIFY_APP_URL is not a valid URL");}
if(!/^file:\/[^/]/.test(process.env.DATABASE_URL||""))errors.push("Production DATABASE_URL must use an absolute persistent SQLite file path");
if((process.env.REELTAP_SYNC_SECRET||"").length<32)errors.push("REELTAP_SYNC_SECRET must have at least 32 characters");
const publicRelease=process.argv.includes("--public");
const configFile=publicRelease?"shopify.app.public.toml":"shopify.app.toml";
const config=readFileSync(resolve(configFile),"utf8");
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
if(present("REELTAP_PLAN_LIMITS_JSON")){
  try{parsePlanLimits(process.env.REELTAP_PLAN_LIMITS_JSON);}catch{errors.push("REELTAP_PLAN_LIMITS_JSON is invalid");}
  if(process.env.REELTAP_ENFORCE_SUBSCRIPTION!=="true")errors.push("Usage limits require subscription enforcement");
}
if(process.env.REELTAP_AI_ENABLED==="true"){
  for(const name of ["OPENAI_API_KEY","REELTAP_PLAN_LIMITS_JSON"])if(!present(name))errors.push(name+" is required for AI assistance");
  if(process.env.REELTAP_ENFORCE_SUBSCRIPTION!=="true")errors.push("AI assistance requires subscription enforcement");
  if(!["REELTAP_VISION_MODEL","REELTAP_TRANSCRIPTION_MODEL","REELTAP_TIMESTAMP_MODEL"].some(present))errors.push("Choose at least one supported AI model");
}
if(process.env.REELTAP_SOCIAL_HEALTH_ENABLED==="true"&&!/^v\d+\.\d+$/.test(process.env.META_OEMBED_GRAPH_VERSION||process.env.META_GRAPH_VERSION||""))warnings.push("Instagram embed diagnostics remain unverified without a supported Meta Graph version");
if(publicRelease){
 const appUrl=config.match(/^application_url\s*=\s*"([^"]*)"/m)?.[1];
 if(present("SHOPIFY_APP_URL")&&appUrl!==process.env.SHOPIFY_APP_URL)errors.push("Public Shopify application_url does not match SHOPIFY_APP_URL");
 if(process.env.SHOPIFY_APP_DISTRIBUTION==="single-merchant")errors.push("Public ReelTap requires App Store distribution in the runtime");
 if(process.env.REELTAP_REQUIRE_DATA_AGREEMENT!=="true")errors.push("Public ReelTap requires merchant acceptance before analytics activation");
 for(const name of ["REELTAP_PRIVACY_URL","REELTAP_TERMS_URL"]){
  try{const u=new URL(process.env[name]||"");if(u.protocol!=="https:"||u.username||u.password)throw new Error();}catch{errors.push(name+" must point to an approved public HTTPS policy");}
 }
 if(!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(process.env.REELTAP_SUPPORT_EMAIL||""))errors.push("A valid public support email is required");
 if(!existsSync("package-lock.json"))errors.push("Commit the verified npm lockfile before public release");
}
for(const warning of warnings)console.warn("WARN "+warning);
for(const error of errors)console.error("BLOCK "+error);
console.log(errors.length?errors.length+" configuration blockers. No secret values printed.":"Required runtime settings present. Live provider approvals, CI and acceptance tests still required.");
process.exitCode=errors.length?1:0;
