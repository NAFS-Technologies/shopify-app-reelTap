import {gql,listVideos,videoView,playlistVideos,type Admin} from "./shopify-content.server";
import {libraryQuery,matchesVideo,searchValue,shopifyQuoted,safeCover} from "./library.mjs";
type Video=ReturnType<typeof videoView>;
type Media={id:string;__typename:string;alt?:string|null;fileStatus?:string;filename?:string;preview?:{image?:{url:string}|null}|null;image?:{url:string}|null;sources?:{url:string;mimeType:string}[];duration?:number};
type Page={nodes:Media[];pageInfo:{hasNextPage:boolean;endCursor:string|null}};
export async function mediaByIds(admin:Admin,ids:string[],withSource=false){
  const unique=[...new Set(ids.filter(id=>/^gid:\/\/shopify\/(Video|MediaImage)\/\d+$/.test(id)))];
  if(!unique.length)return new Map<string,Media>();
  const result=new Map<string,Media>();
  for(let i=0;i<unique.length;i+=100){
  const response=await gql<{nodes:(Media|null)[]}>(admin,"query ReelTapMedia($ids:[ID!]!){nodes(ids:$ids){id __typename ... on Video{fileStatus preview{image{url}} "+(withSource?"sources{url mimeType} duration":"")+"} ... on MediaImage{fileStatus image{url}}}}",{ids:unique.slice(i,i+100)});
  for(const node of response.nodes)if(node)result.set(node.id,node);
  }
  return result;
}
export async function browseVideos(admin:Admin,params:URLSearchParams){
  const q=searchValue(params.get("q")),status=["published","draft"].includes(params.get("status")||"")?params.get("status")!:"all",platform=["instagram","tiktok","shopify"].includes(params.get("platform")||"")?params.get("platform")!:"all";
  let cursor=params.get("after"),pageInfo={hasNextPage:false,endCursor:null as string|null},videos:Video[]=[];
  // Paginate against Shopify's full title index. Scan bounded pages for state/provider.
  for(let i=0;i<4;i++){
    const page=await listVideos(admin,cursor,24,libraryQuery(q),true);
    pageInfo=page.pageInfo;videos=page.nodes.map(videoView).filter(v=>matchesVideo(v,status,platform));
    if(videos.length||!pageInfo.hasNextPage||!pageInfo.endCursor)break;
    cursor=pageInfo.endCursor;
  }
  const media=await mediaByIds(admin,videos.flatMap(v=>[v.thumbnail,v.fileId]),true);
  return {q,status,platform,after:params.get("after"),pageInfo,videos:videos.map(v=>({...v,previewSrc:v.platform==="shopify"?media.get(v.fileId)?.sources?.filter(s=>s.mimeType==="video/mp4").map(s=>safeCover(s.url)).find(Boolean)||"":"",cover:safeCover(media.get(v.thumbnail)?.image?.url)||safeCover(media.get(v.fileId)?.preview?.image?.url)||v.socialCover}))};
}
export async function videoPreview(admin:Admin,v:Video){
  const media=await mediaByIds(admin,[v.fileId,v.thumbnail],true),file=media.get(v.fileId);
  return {url:file?.sources?.filter(s=>s.mimeType==="video/mp4").map(s=>safeCover(s.url)).find(Boolean)||"",cover:safeCover(media.get(v.thumbnail)?.image?.url)||safeCover(file?.preview?.image?.url)||v.socialCover,ready:file?.fileStatus==="READY"};
}
export async function browseFiles(admin:Admin,params:URLSearchParams){
  const q=searchValue(params.get("q")),kind=params.get("kind")==="image"?"IMAGE":"VIDEO";
  const query="media_type:"+kind+" status:READY"+(q?" filename:"+shopifyQuoted(q):"");
  const r=await gql<{files:Page}>(admin,"query ReelTapFilePicker($q:String!,$after:String){files(first:30,after:$after,query:$q,sortKey:CREATED_AT,reverse:true){nodes{id __typename alt fileStatus ... on Video{filename preview{image{url}}} ... on MediaImage{image{url}}} pageInfo{hasNextPage endCursor}}}",{q:query,after:params.get("after")});
  return {q,pageInfo:r.files.pageInfo,files:r.files.nodes.filter(x=>x.fileStatus==="READY"&&x.__typename===(kind==="IMAGE"?"MediaImage":"Video")).map(x=>({id:x.id,title:x.alt||x.filename||x.id.split("/").pop()||"File",cover:safeCover(x.image?.url||x.preview?.image?.url)}))};
}

export async function playlistPreview(admin:Admin,handle:string){
  const videos=await playlistVideos(admin,handle),media=await mediaByIds(admin,videos.flatMap(v=>[v.thumbnail,v.fileId]));
  return videos.map(v=>({id:v.id,handle:v.handle,title:v.title,cover:safeCover(media.get(v.thumbnail)?.image?.url)||safeCover(media.get(v.fileId)?.preview?.image?.url)||v.socialCover}));
}
