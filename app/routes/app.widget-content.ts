import type {LoaderFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {playlistPreview} from "../reeltap/library.server";
import {validPresetHandle} from "../reeltap/widget.mjs";
export async function loader({request}:LoaderFunctionArgs){
 const {admin}=await authenticate.admin(request),playlist=new URL(request.url).searchParams.get("playlist")||"";
 const headers={"Cache-Control":"no-store"};
 if(!validPresetHandle(playlist))return Response.json({playlist,videos:[],error:"Select a valid playlist."},{headers});
 try{return Response.json({playlist,videos:await playlistPreview(admin,playlist),error:""},{headers});}
 catch{return Response.json({playlist,videos:[],error:"Could not load this playlist. Try again."},{headers});}
}
