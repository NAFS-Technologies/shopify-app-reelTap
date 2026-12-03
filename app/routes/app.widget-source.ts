import type {LoaderFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {getPlaylist} from "../reeltap/shopify-content.server";
import {previewVideosByIds} from "../reeltap/library.server";
export async function loader({request}:LoaderFunctionArgs){
 const {admin}=await authenticate.admin(request),handle=new URL(request.url).searchParams.get("handle")||"";
 const headers={"Cache-Control":"no-store"};
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(handle)||handle.length>64)return Response.json({handle,videos:[],error:"Invalid playlist."},{headers});
 try{
  const playlist=await getPlaylist(admin,handle);
  if(!playlist)return Response.json({handle,videos:[],error:"Playlist no longer exists."},{headers});
  const videos=await previewVideosByIds(admin,playlist.videos.slice(0,25));
  return Response.json({handle,videos:videos.slice(0,8)},{headers});
 }catch{return Response.json({handle,videos:[],error:"Playlist preview is unavailable. Verify the selected source in Shopify."},{headers});}
}
