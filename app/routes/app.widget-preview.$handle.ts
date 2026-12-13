import type {LoaderFunctionArgs} from "react-router";
import {authenticate} from "../shopify.server";
import {getVideo,gql} from "../reeltap/shopify-content.server";
import {videoPreview} from "../reeltap/library.server";
import {safeCover} from "../reeltap/library.mjs";

type Variant={id:string;title:string;price:string;availableForSale:boolean};
type Product={id:string;title:string;vendor:string;onlineStoreUrl:string|null;featuredMedia:{preview:{image:{url:string;altText:string|null}|null}|null}|null;variants:{nodes:Variant[]}};
const previewProductsQuery=`query ReelTapPreviewProducts($ids:[ID!]!) {
  shop { currencyCode primaryDomain { url } }
  nodes(ids:$ids) {
    ... on Product {
      id title vendor onlineStoreUrl featuredMedia { preview { image { url altText } } }
      variants(first: 30) { nodes { id title price availableForSale } }
    }
  }
}`;
export async function loader({request,params}:LoaderFunctionArgs){
 const {admin}=await authenticate.admin(request);
 const video=await getVideo(admin,params.handle||"");
 if(!video?.published)return Response.json({error:"Published video not available."},{headers:{"Cache-Control":"no-store"}});
 const [preview,details]=await Promise.all([
   videoPreview(admin,video),
   gql<{shop:{currencyCode:string;primaryDomain:{url:string}};nodes:(Product|null)[]}>(admin,previewProductsQuery,{ids:video.products}),
 ]);
 const products=details.nodes.filter((product):product is Product=>Boolean(product?.id)).map(product=>({
   id:product.id,
   title:product.title,
   vendor:product.vendor,
   url:product.onlineStoreUrl,
   image:safeCover(product.featuredMedia?.preview?.image?.url),
   alt:product.featuredMedia?.preview?.image?.altText||"",
   variants:product.variants.nodes,
 }));
 return Response.json({
   handle:video.handle,title:video.title,platform:video.platform,original:video.permalink,
   captions:video.captions,preview,products,currency:details.shop.currencyCode,storefront:details.shop.primaryDomain.url,
 },{headers:{"Cache-Control":"no-store"}});
}
