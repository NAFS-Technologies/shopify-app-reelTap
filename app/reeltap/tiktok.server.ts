import {createHash,createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
import db from "../db.server";
import {importSocial,type Admin} from "./shopify-content.server";
import {parseSocial} from "./social.mjs";
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
export function tiktokConfigured(){
  return Boolean(process.env.TIKTOK_CLIENT_KEY&&process.env.TIKTOK_CLIENT_SECRET&&/^https:\/\//.test(process.env.SHOPIFY_APP_URL||"")&&/^[0-9a-fA-F]{64}$/.test(process.env.REELTAP_TOKEN_KEY||""));
}
const callback=()=>new URL("/oauth/tiktok/callback",process.env.SHOPIFY_APP_URL||"").toString();
function key(){if(!tiktokConfigured())throw new Error("TikTok integration is not configured.");return Buffer.from(process.env.REELTAP_TOKEN_KEY!,"hex");}
function seal(value:string,shop:string){
  const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key(),iv);
  cipher.setAAD(Buffer.from(shop));
  const body=Buffer.concat([cipher.update(value,"utf8"),cipher.final()]);
  return [iv,cipher.getAuthTag(),body].map(b=>b.toString("base64url")).join(".");
}
function open(value:string,shop:string){
  const [iv,tag,body]=value.split(".").map(v=>Buffer.from(v,"base64url"));
  const cipher=createDecipheriv("aes-256-gcm",key(),iv);cipher.setAAD(Buffer.from(shop));cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(body),cipher.final()]).toString("utf8");
}
type Token={access_token:string;refresh_token:string;expires_in:number;refresh_expires_in:number;open_id:string;scope:string};
async function token(params:Record<string,string>):Promise<Token>{
  const res=await fetch("https://open.tiktokapis.com/v2/oauth/token/",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_key:process.env.TIKTOK_CLIENT_KEY!,client_secret:process.env.TIKTOK_CLIENT_SECRET!,...params}),signal:AbortSignal.timeout(20000),redirect:"error"});
  const data=await res.json() as Token;
  if(!res.ok||!data.access_token||!data.refresh_token||!data.open_id||!data.scope?.split(",").includes("video.list")||!Number.isFinite(data.expires_in)||data.expires_in<=0||!Number.isFinite(data.refresh_expires_in)||data.refresh_expires_in<=0)throw new Error("TikTok authorization failed or video.list permission was not granted.");
  return data;
}
function encrypted(data:Token,shop:string){
  return {access:seal(data.access_token,shop),refresh:seal(data.refresh_token,shop),account:seal(data.open_id,shop),expiresAt:new Date(Date.now()+data.expires_in*1000),refreshExpiresAt:new Date(Date.now()+data.refresh_expires_in*1000),refreshingUntil:null};
}
export async function startTikTok(shop:string){
  if(!tiktokConfigured())throw new Error("TikTok Login Kit has not been configured.");
  if(await db.reelTikTok.findUnique({where:{shop}}))throw new Error("Disconnect the current TikTok account before connecting a new one.");
  const state=randomBytes(32).toString("base64url");
  await db.$transaction([db.reelOAuthState.deleteMany({where:{shop}}),db.reelOAuthState.create({data:{id:hash(state),shop,expiresAt:new Date(Date.now()+10*60000)}})]);
  const url=new URL("https://www.tiktok.com/v2/auth/authorize/");
  url.search=new URLSearchParams({client_key:process.env.TIKTOK_CLIENT_KEY!,response_type:"code",scope:"user.info.basic,video.list",redirect_uri:callback(),state}).toString();
  return url.toString();
}
export async function finishTikTok(state:string,code:string){
  if(!tiktokConfigured()||! /^[A-Za-z0-9_-]{43}$/.test(state)||!code||code.length>4096)throw new Error("Invalid authorization.");
  const record=await db.reelOAuthState.findUnique({where:{id:hash(state)}});
  if(!record||record.expiresAt<new Date())throw new Error("Authorization expired. Start again from ReelTap.");
  const claimed=await db.reelOAuthState.deleteMany({where:{id:record.id,expiresAt:{gt:new Date()}}});
  if(!claimed.count)throw new Error("Authorization already used.");
  if(!await db.session.findFirst({where:{shop:record.shop,isOnline:false},select:{id:true}}))throw new Error("ReelTap is no longer installed.");
  const data=await token({code,grant_type:"authorization_code",redirect_uri:callback()});
  // A merchant must confirm the pending account from authenticated Shopify admin.
  if(!await db.session.findFirst({where:{shop:record.shop,isOnline:false},select:{id:true}}))throw new Error("ReelTap is no longer installed.");
  await db.reelTikTok.create({data:{shop:record.shop,...encrypted(data,record.shop),confirmed:false}});
}
export async function confirmTikTok(shop:string){
  const r=await db.reelTikTok.updateMany({where:{shop,confirmed:false},data:{confirmed:true}});
  if(!r.count)throw new Error("No pending connection. Authorize TikTok first.");
}
export async function tiktokStatus(shop:string){
  const row=await db.reelTikTok.findUnique({where:{shop},select:{confirmed:true,refreshExpiresAt:true,lastSync:true,account:true}});
  let accountName:string|null=null;
  if(row&&tiktokConfigured()&&!row.confirmed){try{const access=await accessToken(shop,true);const r=await fetch("https://open.tiktokapis.com/v2/user/info/?fields=display_name",{headers:{Authorization:"Bearer "+access},signal:AbortSignal.timeout(5000),redirect:"error"});const data=await r.json() as {data?:{user?:{display_name?:string}}};if(r.ok)accountName=data.data?.user?.display_name||null;}catch{/* show pending connection without display name */}}
  return {accountName,configured:tiktokConfigured(),connected:Boolean(row?.confirmed),pending:Boolean(row&&!row.confirmed),expired:Boolean(row&&row.refreshExpiresAt<new Date()),lastSync:row?.lastSync?.toISOString()||null};
}
async function accessToken(shop:string,allowPending=false){
  const row=await db.reelTikTok.findUnique({where:{shop}});
  if(!row||(!allowPending&&!row.confirmed))throw new Error("Connect TikTok first.");
  if(row.expiresAt.getTime()>Date.now()+120000)return open(row.access,shop);
  if(row.refreshExpiresAt<new Date())throw new Error("TikTok authorization expired. Disconnect and reconnect.");
  const lock=await db.reelTikTok.updateMany({where:{shop,access:row.access,OR:[{refreshingUntil:null},{refreshingUntil:{lt:new Date()}}]},data:{refreshingUntil:new Date(Date.now()+60000)}});
  if(!lock.count)throw new Error("TikTok authorization is refreshing. Try again shortly.");
  try{
    const data=await token({grant_type:"refresh_token",refresh_token:open(row.refresh,shop)});
    if(data.open_id!==open(row.account,shop))throw new Error("TikTok account changed. Reconnect.");
    const updated=await db.reelTikTok.updateMany({where:{shop,access:row.access},data:encrypted(data,shop)});
    if(!updated.count)throw new Error("TikTok account disconnected during refresh.");
    return data.access_token;
  }catch(e){await db.reelTikTok.updateMany({where:{shop,access:row.access},data:{refreshingUntil:null}});throw e;}
}
export async function disconnectTikTok(shop:string){
  let revoked=false;
  try{
    const access=await accessToken(shop,true);
    const r=await fetch("https://open.tiktokapis.com/v2/oauth/revoke/",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_key:process.env.TIKTOK_CLIENT_KEY!,client_secret:process.env.TIKTOK_CLIENT_SECRET!,token:access}),signal:AbortSignal.timeout(10000),redirect:"error"});
    revoked=r.ok;
  }catch{/* always remove local credentials */}
  await db.$transaction([db.reelTikTok.deleteMany({where:{shop}}),db.reelOAuthState.deleteMany({where:{shop}})]);
  return revoked;
}
export async function syncTikTok(admin:Admin,shop:string,after?:number){
  const access=await accessToken(shop);
  let added=0,skipped=0,cursor:number|undefined=after,next:number|null=null;
  for(let page=0;page<(after?1:3);page++){
    const res=await fetch("https://open.tiktokapis.com/v2/video/list/?fields=id,share_url,title,video_description,create_time,cover_image_url",{method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify({max_count:20,...(cursor?{cursor}:{})}),signal:AbortSignal.timeout(15000),redirect:"error"});
    const body=await res.json() as {data?:{videos?:{id:string;share_url:string;title?:string;video_description?:string;create_time?:number;cover_image_url?:string}[];cursor?:number;has_more?:boolean};error?:{code:string}};
    if(!res.ok||body.error?.code!=="ok"||!Array.isArray(body.data?.videos))throw new Error("TikTok video listing failed. Check authorized permissions.");
    for(const video of body.data.videos){
      try{const parsed=parseSocial(video.share_url);if(parsed.platform!=="tiktok"||parsed.externalId!==video.id){skipped++;continue;}}catch{skipped++;continue;}
      if(await importSocial(admin,video.share_url,video.video_description||video.title||"",{creator:new URL(video.share_url).pathname.split("/")[1]?.replace(/^@/,""),cover:video.cover_image_url,expires:new Date(Date.now()+5*3600000).toISOString(),posted:Number.isFinite(video.create_time)&&Number(video.create_time)>0?new Date(Number(video.create_time)*1000).toISOString():undefined}))added++;else skipped++;
    }
    if(!body.data.has_more||!Number.isSafeInteger(body.data.cursor)||body.data.cursor===cursor){next=null;break;}
    cursor=body.data.cursor;next=cursor??null;
  }
  await db.reelTikTok.updateMany({where:{shop},data:{lastSync:new Date()}});
  return {added,skipped,next};
}
