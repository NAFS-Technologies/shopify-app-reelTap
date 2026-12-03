import type {LoaderFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {getVideo,productNames} from "../reeltap/shopify-content.server";
import {videoPreview} from "../reeltap/library.server";
export async function loader({request,params}:LoaderFunctionArgs){
 const {admin}=await authenticate.admin(request);
 const video=await getVideo(admin,params.handle||"");
 if(!video?.published)return Response.json({error:"Published video not available."},{headers:{"Cache-Control":"no-store"}});
 const [preview,products]=await Promise.all([videoPreview(admin,video),productNames(admin,video.products)]);
 return Response.json({handle:video.handle,title:video.title,platform:video.platform,original:video.permalink,captions:video.captions,preview,products:video.products.map(id=>products[id]||"Tagged product")},{headers:{"Cache-Control":"no-store"}});
}
