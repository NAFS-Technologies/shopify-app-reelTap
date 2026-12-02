import {randomBytes} from "node:crypto";
import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {lookupIntake,acceptSubmission} from "../reeltap/ugc.server";
const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
const form='<form method="post"><label>Creator display name<input required maxlength="100" name="creator" autocomplete="nickname"></label><label>Public Instagram Reel or TikTok URL<input type="url" required maxlength="1000" name="link"></label><label class="check"><input type="checkbox" name="rights" value="yes" required> I have the necessary rights and give this store permission to review and display this public video. I understand it will be reviewed before publishing.</label><div hidden><label>Leave empty<input name="website" tabindex="-1" autocomplete="off"></label></div><button>Submit video</button></form>';
function page(content:string,status=200,nonce=""){return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ReelTap video submission</title><style>body{font:16px/1.5 system-ui;background:#f4f4f4;color:#171717;margin:0;padding:24px}main{max-width:480px;margin:30px auto;background:white;border-radius:16px;padding:24px}label{display:grid;gap:6px;margin:18px 0}input{font:inherit;padding:10px;border:1px solid #666;border-radius:6px;min-width:0}.check{display:flex;align-items:flex-start;gap:10px}.check input{width:20px;height:20px;flex:none}button{min-height:44px;width:100%;background:#171717;color:#fff;border:0;border-radius:8px;font:inherit;cursor:pointer}a{color:#005d50}:focus-visible{outline:3px solid #008060;outline-offset:2px}</style></head><body><main><small>REELTAP</small><h1>Share your video</h1>'+content+'</main></body></html>',{status,headers:nonce?{...headers,"Content-Security-Policy":headers["Content-Security-Policy"]+"; script-src 'nonce-"+nonce+"'; connect-src 'self' https://storage.googleapis.com https://*.storage.googleapis.com"}:headers});}
export async function loader({params}:LoaderFunctionArgs){
  const link=await lookupIntake(params.token||"");
  if(!link)return page("<p>This submission link has expired or is unavailable.</p>",404);
  if(!link.allowUploads||link.uploadCount>=20)return page("<p>Submit a public video link for review. Do not include private information.</p>"+form);
  const nonce=randomBytes(18).toString("base64url");
  const upload='<hr><h2>Upload a video</h2><form id="ugc-file" method="post" enctype="multipart/form-data"><label>Creator display name<input required maxlength="100" name="creator"></label><label>Video file (MP4, MOV or WebM, up to 25 MB)<input type="file" accept="video/mp4,video/quicktime,video/webm" required name="video"></label><label class="check"><input type="checkbox" name="rights" required> I have the rights to share this file and authorize the store to upload it to Shopify. The file may be accessible through Shopify’s public CDN before moderation. Do not upload private or confidential material.</label><button type="submit" disabled>Upload video</button><noscript><p>Enable JavaScript for a direct Shopify upload.</p></noscript><p id="upload-state" role="status" aria-live="polite"></p></form>';
  return page("<p>Submit a public video link or authorized file for review.</p>"+form+upload+'<script nonce="'+nonce+'">'+"const form=document.getElementById(\"ugc-file\");\nform.querySelector(\"button\").disabled=false;\nform.addEventListener(\"submit\",async event=>{\n  event.preventDefault();const button=form.querySelector(\"button\"),state=document.getElementById(\"upload-state\"),file=form.elements.video.files[0],creator=form.elements.creator.value;\n  if(!file||!form.elements.rights.checked||file.size>25*1024*1024){state.textContent=\"Choose a video up to 25 MB and confirm rights.\";return;}\n  button.disabled=true;\n  const endpoint=location.pathname.replace(\"/ugc/\",\"/ugc-upload/\");\n  async function call(body){const r=await fetch(endpoint,{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify(body)}),x=await r.json();if(!r.ok)throw new Error(x.error||\"Upload failed.\");return x;}\n  try{\n    state.textContent=\"Preparing Shopify upload…\";\n    const target=await call({intent:\"begin\",name:file.name,mime:file.type,size:file.size,creator,rights:true});\n    const fields=new FormData();for(const p of target.parameters)fields.append(p.name,p.value);fields.append(\"file\",file);\n    state.textContent=\"Uploading directly to Shopify…\";\n    const result=await fetch(target.url,{method:\"POST\",body:fields,credentials:\"omit\"});if(!result.ok)throw new Error(\"Shopify upload failed.\");\n    state.textContent=\"Registering your submission…\";await call({intent:\"finish\",submission:target.submission});\n    state.textContent=\"Thank you. Your video is awaiting review.\";form.reset();\n  }catch(e){state.textContent=e.message||\"Unable to submit video.\";}finally{button.disabled=false;}\n});"+'</script>',200,nonce);
}
export async function action({request,params}:ActionFunctionArgs){
  const raw=params.token||"";
  if(!await lookupIntake(raw))return page("<p>This submission link is unavailable.</p>",404);
  if(request.headers.get("origin")!==new URL(process.env.SHOPIFY_APP_URL||request.url).origin)return page("<p>Open the original submission page and try again.</p>",403);
  if(!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return page("<p>Invalid submission.</p>",400);
  try{
    const reader=request.body?.getReader();if(!reader)throw new Error("Missing form");
    const decoder=new TextDecoder();let size=0,body="";
    for(let part=await reader.read();!part.done;part=await reader.read()){
      size+=part.value.byteLength;
      if(size>8192){
        await reader.cancel();
        throw new Error("Too large");
      }
      body+=decoder.decode(part.value,{stream:true});
    }
    body+=decoder.decode();
    const data=new URLSearchParams(body);
    if(data.get("website"))throw new Error("Invalid form");
    await acceptSubmission(raw,{link:data.get("link")||"",creator:data.get("creator")||"",rights:data.get("rights")==="yes"});
    return page("<p>Thank you. Your video has been submitted for review.</p>");
  }catch{return page('<p role="alert">Unable to submit. Check the public video link, rights confirmation and whether it has already been submitted.</p>'+form,400);}
}
