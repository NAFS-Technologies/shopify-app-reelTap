import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {lookupIntake,acceptSubmission} from "../reeltap/ugc.server";
const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
const form='<form method="post"><label>Creator display name<input required maxlength="100" name="creator" autocomplete="nickname"></label><label>Public Instagram Reel or TikTok URL<input type="url" required maxlength="1000" name="link"></label><label class="check"><input type="checkbox" name="rights" value="yes" required> I have the necessary rights and give this store permission to review and display this public video. I understand it will be reviewed before publishing.</label><div hidden><label>Leave empty<input name="website" tabindex="-1" autocomplete="off"></label></div><button>Submit video</button></form>';
function page(content:string,status=200){return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ReelTap video submission</title><style>body{font:16px/1.5 system-ui;background:#f4f4f4;color:#171717;margin:0;padding:24px}main{max-width:480px;margin:30px auto;background:white;border-radius:16px;padding:24px}label{display:grid;gap:6px;margin:18px 0}input{font:inherit;padding:10px;border:1px solid #666;border-radius:6px;min-width:0}.check{display:flex;align-items:flex-start;gap:10px}.check input{width:20px;height:20px;flex:none}button{min-height:44px;width:100%;background:#171717;color:#fff;border:0;border-radius:8px;font:inherit;cursor:pointer}a{color:#005d50}:focus-visible{outline:3px solid #008060;outline-offset:2px}</style></head><body><main><small>REELTAP</small><h1>Share your video</h1>'+content+'</main></body></html>',{status,headers});}
export async function loader({params}:LoaderFunctionArgs){
  if(!await lookupIntake(params.token||""))return page("<p>This submission link has expired or is unavailable.</p>",404);
  return page("<p>Submit a public video for review. Do not include private information. No video file is uploaded.</p>"+form);
}
export async function action({request,params}:ActionFunctionArgs){
  const raw=params.token||"";
  if(!await lookupIntake(raw))return page("<p>This submission link is unavailable.</p>",404);
  if(request.headers.get("origin")!==new URL(process.env.SHOPIFY_APP_URL||request.url).origin)return page("<p>Open the original submission page and try again.</p>",403);
  if(!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return page("<p>Invalid submission.</p>",400);
  try{
    const reader=request.body?.getReader();if(!reader)throw new Error("Missing form");
    const decoder=new TextDecoder();let size=0,body="";
    while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>8192){await reader.cancel();throw new Error("Too large");}body+=decoder.decode(part.value,{stream:true});}body+=decoder.decode();
    const data=new URLSearchParams(body);
    if(data.get("website"))throw new Error("Invalid form");
    await acceptSubmission(raw,{link:data.get("link")||"",creator:data.get("creator")||"",rights:data.get("rights")==="yes"});
    return page("<p>Thank you. Your video has been submitted for review.</p>");
  }catch{return page('<p role="alert">Unable to submit. Check the public video link, rights confirmation and whether it has already been submitted.</p>'+form,400);}
}
