import type {LoaderFunctionArgs} from "react-router";
import {finishTikTok} from "../reeltap/tiktok.server";
export async function loader({request}:LoaderFunctionArgs){
  const url=new URL(request.url);
  const headers={"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
  if(url.searchParams.has("error"))return new Response("TikTok authorization was declined. Return to ReelTap.",{status:400,headers});
  try{await finishTikTok(url.searchParams.get("state")||"",url.searchParams.get("code")||"");
    return new Response("TikTok authorization received. Close this tab, return to ReelTap Integrations, refresh the page and confirm the account.",{headers});
  }catch{return new Response("Could not complete authorization. Return to ReelTap and restart the connection.",{status:400,headers});}
}
