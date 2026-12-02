import {parseSocial} from "./social.mjs";
import {embedHealth,healthDue} from "./social-health.mjs";
import {listVideos,videoView,getVideo,patchVideo,type Admin} from "./shopify-content.server";
export const socialHealthEnabled=()=>process.env.REELTAP_SOCIAL_HEALTH_ENABLED==="true";
let hour=0,requests=0;
function reserve(){
  const h=Math.floor(Date.now()/3600000);if(h!==hour){hour=h;requests=0;}
  if(requests>=100)throw new Error("Provider health-check budget reached. Try again later.");
  requests++;
}
async function check(admin:Admin,video:ReturnType<typeof videoView>){
  if(video.platform==="shopify")return;
  const parsed=parseSocial(video.permalink);
  if(parsed.platform!==video.platform)throw new Error("Social source does not match the video.");
  const version=process.env.META_OEMBED_GRAPH_VERSION||process.env.META_GRAPH_VERSION||"";
  if(parsed.platform==="instagram"&&!/^v\d+\.\d+$/.test(version)){
    await patchVideo(admin,video.id,{health_status:"unverified",health_checked_at:new Date().toISOString()});return "unverified";
  }
  const url=new URL(parsed.platform==="instagram"?"https://graph.facebook.com/"+version+"/instagram_oembed":"https://www.tiktok.com/oembed");
  url.searchParams.set("url",parsed.permalink);
  if(parsed.platform==="instagram")url.searchParams.set("omitscript","true");
  reserve();
  let status="unverified";
  try{
    const response=await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(6000),redirect:"error"});
    // Only inspect a bounded JSON response. Never render or retain provider HTML.
    let body:unknown=null;
    const length=Number(response.headers.get("content-length")||0);
    if(response.ok&&length<=131072&&response.body){
      const reader=response.body.getReader(),decoder=new TextDecoder();let bytes=0,raw="";
      for(let part=await reader.read();!part.done;part=await reader.read()){
        bytes+=part.value.byteLength;
        if(bytes>131072){
          await reader.cancel();
          throw new Error("Provider response too large.");
        }
        raw+=decoder.decode(part.value,{stream:true});
      }
      body=JSON.parse(raw+decoder.decode());
    }else await response.body?.cancel();
    status=embedHealth(response.status,body,parsed.platform);
  }catch{/* Provider/network errors are not proof of removed content. */}
  await patchVideo(admin,video.id,{health_status:status,health_checked_at:new Date().toISOString()});
  return status;
}
export async function checkSocialVideo(admin:Admin,handle:string){
  if(!socialHealthEnabled())throw new Error("Social diagnostics are disabled.");
  const video=await getVideo(admin,handle);
  if(!video||video.platform==="shopify")throw new Error("Select a social video.");
  if(!healthDue(video.healthCheckedAt))return video.healthStatus||"unverified";
  return check(admin,video);
}
export async function runSocialHealthBatch(admin:Admin,after:string|null){
  if(!socialHealthEnabled())return {cursor:after,checked:0};
  const page=await listVideos(admin,after,8);
  let checked=0;
  for(const entry of page.nodes){const video=videoView(entry);if(video.platform!=="shopify"&&healthDue(video.healthCheckedAt)){await check(admin,video);checked++;}}
  return {cursor:page.pageInfo.hasNextPage?page.pageInfo.endCursor:null,checked};
}
