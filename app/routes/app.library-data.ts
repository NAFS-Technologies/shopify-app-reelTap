import type {LoaderFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {browseVideos,browseFiles} from "../reeltap/library.server";
export async function loader({request}:LoaderFunctionArgs){
  const {admin}=await authenticate.admin(request),p=new URL(request.url).searchParams;
  return Response.json(p.get("resource")==="files"?await browseFiles(admin,p):await browseVideos(admin,p),{headers:{"Cache-Control":"no-store"}});
}
