import { createHash } from "node:crypto";
import type { authenticate } from "../shopify.server";
import { normalizeTiming,parseCaptions } from "./timing.mjs";
import { normalizeRule,smartSelect } from "./smart.mjs";
import db from "../db.server";
import {productFeedHandle,mergeProductFeed} from "./product-index.mjs";
import {safeCover} from "./library.mjs";
import { parseSocial, instagramUsername } from "./social.mjs";

export type Admin = Awaited<ReturnType<typeof authenticate.admin>>["admin"];
type Field = { key: string; value: string | null };
type Entry = { id: string; handle: string; fields: Field[]; capabilities: { publishable: { status: string } | null } };
type Page<T> = { nodes: T[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };
type Mutation = { metaobject: { id: string } | null; userErrors: { message: string }[] };
const VIDEO = "$app:reeltap_video";
const SOURCE = "$app:reeltap_source";
const fields = "id handle fields { key value } capabilities { publishable { status } }";
export const getField = (entry: Entry, key: string) => entry.fields.find(f => f.key === key)?.value || "";
const handleFor = (platform: string, id: string) => platform + "-" + createHash("sha256").update(id).digest("hex").slice(0, 32);
export async function gql<T>(admin: Admin, query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const response = await admin.graphql(query, { variables });
  const body = await response.json() as { data?: T; errors?: { message: string }[] };
  if (!response.ok || body.errors?.length || !body.data) throw new Error("Shopify could not complete the request. Check permissions and app deployment.");
  return body.data;
}
function check(result: Mutation) {
  if (result.userErrors.length || !result.metaobject) throw new Error(result.userErrors.map(e => e.message).join("; ") || "Shopify did not save the record.");
  return result.metaobject;
}
async function list(admin: Admin, type: string, after: string | null = null, size=50, query:string|null=null, reverse=false) {
  const data = await gql<{ metaobjects: Page<Entry> }>(admin,
    "query ReelTapEntries($type:String!, $after:String,$size:Int!,$query:String,$reverse:Boolean!){metaobjects(type:$type,first:$size,after:$after,query:$query,reverse:$reverse){nodes{" + fields + "} pageInfo{hasNextPage endCursor}}}", {type,after,size,query,reverse});
  return data.metaobjects;
}
export const listVideos = (admin: Admin, after: string | null = null, size=50, query:string|null=null, reverse=false) => list(admin, VIDEO, after,size,query,reverse);
export const listSources = (admin: Admin, after: string|null=null,size=50) => list(admin, SOURCE,after,size);
async function find(admin: Admin, type: string, handle: string) {
  const data = await gql<{ metaobjectByHandle: Entry | null }>(admin,
    "query ReelTapFind($handle:MetaobjectHandleInput!){metaobjectByHandle(handle:$handle){" + fields + "}}", {handle:{type,handle}});
  return data.metaobjectByHandle;
}
const asFields = (values: Record<string,string>) => Object.entries(values).map(([key,value])=>({key,value}));
async function create(admin: Admin, type: string, handle: string, values: Record<string,string>, draft: boolean) {
  const data = await gql<{ metaobjectCreate: Mutation }>(admin,
    "mutation ReelTapCreate($input:MetaobjectCreateInput!){metaobjectCreate(metaobject:$input){metaobject{id} userErrors{message}}}",
    {input:{type,handle,fields:asFields(values),...(draft?{capabilities:{publishable:{status:"DRAFT"}}}:{})}});
  return check(data.metaobjectCreate);
}
export async function importSocial(admin: Admin, input: string, caption = "", metadata:{cover?:string;expires?:string;creator?:string;posted?:string;onlyNew?:boolean}={}) {
  const {platform,externalId,permalink} = parseSocial(input);
  const handle = handleFor(platform,externalId);
  const existing=await find(admin,VIDEO,handle);
  const cover=safeCover(metadata.cover);
  const extra:Record<string,string>={};
  if(cover&&metadata.expires&&Number.isFinite(Date.parse(metadata.expires)))Object.assign(extra,{social_cover:cover,cover_expires:metadata.expires});
  if(caption)extra.source_caption=caption.slice(0,8000);
  if(metadata.creator)extra.creator=metadata.creator.replace(/\s+/g," ").slice(0,120);
  if(metadata.posted&&Number.isFinite(Date.parse(metadata.posted)))extra.posted_at=new Date(metadata.posted).toISOString();
  if(existing){if(metadata.onlyNew)return false;const changed=Object.fromEntries(Object.entries(extra).filter(([key,value])=>getField(existing,key)!==value));if(Object.keys(changed).length)await patchVideo(admin,existing.id,changed);return false;}
  try {
    await create(admin,VIDEO,handle,{title:caption.trim().replace(/\s+/g," ").slice(0,120)|| (platform==="instagram"?"Instagram Reel":"TikTok video"),platform,permalink,external_id:externalId,imported_at:new Date().toISOString(),...extra},true);
  } catch (error) {
    if (await find(admin,VIDEO,handle)) return false;
    throw error;
  }
  return true;
}
export async function listFiles(admin: Admin) {
  const data = await gql<{files:Page<{id:string;alt:string|null;fileStatus:string;__typename:string}>}>(admin,
    "query ReelTapFiles{files(first:50,query:\"media_type:VIDEO\",sortKey:CREATED_AT,reverse:true){nodes{__typename id alt fileStatus} pageInfo{hasNextPage endCursor}}}");
  return data.files.nodes.filter(f=>f.__typename==="Video"&&f.fileStatus==="READY");
}
export async function importFile(admin: Admin, id: string, title: string, creator="") {
  if (!/^gid:\/\/shopify\/Video\/\d+$/.test(id)) throw new Error("Select a Shopify video.");
  const data = await gql<{node:{__typename:string;fileStatus:string}|null}>(admin,
    "query ReelTapFile($id:ID!){node(id:$id){__typename ... on Video{fileStatus}}}",{id});
  if(data.node?.__typename!=="Video"||data.node.fileStatus!=="READY") throw new Error("Video is not ready or does not belong to this store.");
  const handle=handleFor("shopify",id);
  if(await find(admin,VIDEO,handle))return false;
  await create(admin,VIDEO,handle,{title:title.trim().replace(/\s+/g," ").slice(0,120)||"Shopify video",platform:"shopify",video_file:id,external_id:id,imported_at:new Date().toISOString(),...(creator?{creator:creator.trim().slice(0,120)}:{})},true);
  return true;
}
export async function updateVideo(admin:Admin,handle:string,title:string,playlist:string,products:string[],publish:boolean,thumbnail:string,transcript:string,timing:unknown,captions:string) {
  const entry=await find(admin,VIDEO,handle);
  if(!entry)throw new Error("Video no longer exists.");
  if(publish&&getField(entry,"platform")==="shopify"){
    const r=await gql<{node:{fileStatus?:string}|null}>(admin,"query ReelTapPublishReady($id:ID!){node(id:$id){... on Video{fileStatus}}}",{id:getField(entry,"video_file")});
    if(r.node?.fileStatus!=="READY")throw new Error("Shopify video is not ready.");
  }
  title=title.trim();playlist=playlist.trim();
  if(!title||title.length>120||/[\r\n]/.test(title)||playlist.length>80||/[\r\n]/.test(playlist))throw new Error("Enter a title (1–120 characters) and optional playlist (up to 80 characters).");
  if(products.length>10||products.some(id=>!/^gid:\/\/shopify\/Product\/\d+$/.test(id)))throw new Error("Choose at most 10 products.");
  const ids=[...new Set(products)];
  if(ids.length){
    const data=await gql<{nodes:({id:string;__typename:string}|null)[]}>(admin,"query ReelTapProducts($ids:[ID!]!){nodes(ids:$ids){__typename id}}",{ids});
    if(data.nodes.length!==ids.length||data.nodes.some(n=>n?.__typename!=="Product"))throw new Error("One or more products are unavailable.");
  }
  if(transcript.length>8000)throw new Error("Transcript must be 8,000 characters or fewer.");
  if(thumbnail){
    if(!/^gid:\/\/shopify\/MediaImage\/\d+$/.test(thumbnail))throw new Error("Select a Shopify image.");
    const result=await gql<{node:{__typename:string;fileStatus:string}|null}>(admin,"query ReelTapThumbnail($id:ID!){node(id:$id){__typename ... on MediaImage{fileStatus}}}",{id:thumbnail});
    if(result.node?.__typename!=="MediaImage"||result.node.fileStatus!=="READY")throw new Error("Thumbnail is unavailable.");
  }
  const cues=normalizeTiming(timing,ids);
  if(getField(entry,"platform")!=="shopify"&&(cues.length||captions.trim()))throw new Error("Timed hotspots and captions require Shopify-hosted video.");
  const captionCues=parseCaptions(captions);
  const data=await gql<{metaobjectUpdate:Mutation}>(admin,
    "mutation ReelTapUpdate($id:ID!,$input:MetaobjectUpdateInput!){metaobjectUpdate(id:$id,metaobject:$input){metaobject{id} userErrors{message}}}",
    {id:entry.id,input:{fields:asFields({title,playlist,products:JSON.stringify(ids),thumbnail:JSON.stringify(thumbnail?[thumbnail]:[]),transcript:transcript.trim(),timing:JSON.stringify(cues),captions:JSON.stringify(captionCues),caption_source:captions.trim()}),capabilities:{publishable:{status:publish?"ACTIVE":"DRAFT"}}}});
  const result=check(data.metaobjectUpdate);
  try{await syncProductIndex(admin,entry.id,videoView(entry).products,ids,publish);}catch{throw new Error("Video saved in Shopify, but the product feed index needs repair. Rebuild it from Content health.");}
  return result;
}
export async function deleteVideo(admin:Admin,handle:string){
  const entry=await find(admin,VIDEO,handle);
  if(!entry) return;
  const data=await gql<{metaobjectDelete:{deletedId:string|null;userErrors:{message:string}[]}}>(admin,
    "mutation ReelTapDelete($id:ID!){metaobjectDelete(id:$id){deletedId userErrors{message}}}",{id:entry.id});
  if(data.metaobjectDelete.userErrors.length)throw new Error(data.metaobjectDelete.userErrors.map(e=>e.message).join("; "));
  try{await syncProductIndex(admin,entry.id,videoView(entry).products,[],false);}catch{/* Shopify removes deleted references; remaining index entries are filtered at render time. */}
}
export function videoView(entry:Entry){
  let products:string[]=[];
  try{const parsed:unknown=JSON.parse(getField(entry,"products")||"[]");if(Array.isArray(parsed))products=parsed.filter((p):p is string=>typeof p==="string");}catch{/* corrupted references can be replaced */}
  return {id:entry.id,handle:entry.handle,title:getField(entry,"title"),platform:getField(entry,"platform"),permalink:getField(entry,"permalink"),playlist:getField(entry,"playlist"),products,thumbnail:getThumbnail(entry),transcript:getField(entry,"transcript"),timing:readTiming(entry),captions:getField(entry,"caption_source"),importedAt:getField(entry,"imported_at"),published:entry.capabilities.publishable?.status==="ACTIVE",healthStatus:getField(entry,"health_status"),healthCheckedAt:getField(entry,"health_checked_at"),sourceCaption:getField(entry,"source_caption"),creator:getField(entry,"creator"),postedAt:getField(entry,"posted_at"),socialCover:Date.parse(getField(entry,"cover_expires"))>Date.now()?safeCover(getField(entry,"social_cover")):"",fileId:getField(entry,"video_file"),externalId:getField(entry,"external_id")};
}
export const instagramConfigured=()=>Boolean(process.env.META_IG_ID&&process.env.META_ACCESS_TOKEN&&/^v\d+\.\d+$/.test(process.env.META_GRAPH_VERSION||""));
export async function saveSource(admin:Admin,raw:string){
  const username=instagramUsername(raw);
  const handle=handleFor("instagram",username);
  if(!(await find(admin,SOURCE,handle)))await create(admin,SOURCE,handle,{username},false);
  return username;
}
export async function removeSource(admin:Admin,raw:string){
  const entry=await find(admin,SOURCE,handleFor("instagram",instagramUsername(raw)));
  if(!entry)return;
  const data=await gql<{metaobjectDelete:{userErrors:{message:string}[]}}>(admin,"mutation ReelTapDeleteSource($id:ID!){metaobjectDelete(id:$id){userErrors{message}}}",{id:entry.id});
  if(data.metaobjectDelete.userErrors.length)throw new Error("Could not remove source.");
}
export async function syncInstagram(admin:Admin,raw:string,after=""){
  const username=instagramUsername(raw);
  if(!instagramConfigured())throw new Error("Instagram discovery is not configured by ReelTap.");
  if(after&&(!/^[A-Za-z0-9_+=/-]{1,2048}$/.test(after)))throw new Error("Invalid Instagram page cursor.");
  const igId=process.env.META_IG_ID!;
  if(!/^\d+$/.test(igId))throw new Error("Instagram discovery configuration is invalid.");
  const url=new URL("https://graph.facebook.com/"+process.env.META_GRAPH_VERSION+"/"+igId);
  url.searchParams.set("fields","business_discovery.username("+username+"){media.limit(25)"+(after?".after("+after+")":"")+"{id,caption,media_type,permalink,timestamp,thumbnail_url}}");
  const res=await fetch(url,{headers:{Authorization:"Bearer "+process.env.META_ACCESS_TOKEN},signal:AbortSignal.timeout(15000),redirect:"error"});
  const json=await res.json() as {business_discovery?:{media?:{data?:{media_type:string;permalink:string;caption?:string;thumbnail_url?:string;timestamp?:string}[];paging?:{cursors?:{after?:string}}}}};
  const mediaPage=json.business_discovery?.media;
  if(!res.ok||!mediaPage?.data)throw new Error("Instagram discovery failed. Verify the professional account, cursor and permissions.");
  let added=0,skipped=0;
  for(const media of mediaPage.data){
    if(media.media_type!=="VIDEO")continue;
    try{parseSocial(media.permalink);}catch{continue;}
    if(await importSocial(admin,media.permalink,media.caption||"",{creator:username,cover:media.thumbnail_url,expires:new Date(Date.now()+4*3600000).toISOString(),posted:media.timestamp}))added++;else skipped++;
  }
  const cursor=mediaPage.paging?.cursors?.after||"";
  return {added,skipped,next:mediaPage.data.length&&cursor!==after&&/^[A-Za-z0-9_+=/-]{1,2048}$/.test(cursor)?cursor:""};
}

const PLAYLIST = "$app:reeltap_playlist";
export const listPlaylists = (admin:Admin,after:string|null=null) => list(admin,PLAYLIST,after);
export async function getVideo(admin:Admin,handle:string){
  const entry=await find(admin,VIDEO,handle);
  return entry?videoView(entry):null;
}
export function playlistView(entry:Entry){
  let videos:string[]=[];
  try{const v:unknown=JSON.parse(getField(entry,"videos")||"[]");if(Array.isArray(v))videos=v.filter((id):id is string=>typeof id==="string");}catch{/* empty invalid list */}
  return {id:entry.id,handle:entry.handle,title:getField(entry,"title"),videos,rule:getField(entry,"rule_kind")||"manual",ruleValue:getField(entry,"rule_value")};
}
export async function getPlaylist(admin:Admin,handle:string){
  const entry=await find(admin,PLAYLIST,handle);
  return entry?playlistView(entry):null;
}
export async function savePlaylist(admin:Admin,handle:string,title:string,videos:string[],isNew:boolean,ruleKind="manual",ruleValue=""){
  handle=handle.trim().toLowerCase();title=title.trim();
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(handle)||handle.length>64)throw new Error("Use a handle of up to 64 lowercase letters, numbers and hyphens.");
  if(!title||title.length>120||/[\r\n]/.test(title))throw new Error("Enter a playlist title.");
  if(videos.length>25||videos.some(id=>!/^gid:\/\/shopify\/Metaobject\/\d+$/.test(id)))throw new Error("Select up to 25 videos.");
  const existing=await find(admin,PLAYLIST,handle);
  if(isNew&&existing)throw new Error("That playlist handle is already in use.");
  if(!isNew&&!existing)throw new Error("Playlist not found.");
  const rule=normalizeRule(ruleKind,ruleValue);
  const values={title,videos:JSON.stringify([...new Set(videos)]),rule_kind:rule.kind,rule_value:rule.value};
  if(!existing)return create(admin,PLAYLIST,handle,values,false);
  const data=await gql<{metaobjectUpdate:Mutation}>(admin,"mutation ReelTapPlaylistUpdate($id:ID!,$input:MetaobjectUpdateInput!){metaobjectUpdate(id:$id,metaobject:$input){metaobject{id} userErrors{message}}}",{id:existing.id,input:{fields:asFields(values)}});
  return check(data.metaobjectUpdate);
}
export async function deletePlaylist(admin:Admin,handle:string){
  const entry=await find(admin,PLAYLIST,handle);
  if(!entry)return;
  const data=await gql<{metaobjectDelete:{userErrors:{message:string}[]}}>(admin,"mutation ReelTapPlaylistDelete($id:ID!){metaobjectDelete(id:$id){userErrors{message}}}",{id:entry.id});
  if(data.metaobjectDelete.userErrors.length)throw new Error("Could not remove playlist.");
}

function getThumbnail(entry:Entry){
  try{const list:unknown=JSON.parse(getField(entry,"thumbnail")||"[]");return Array.isArray(list)&&typeof list[0]==="string"?list[0]:"";}catch{return "";}
}
export async function listImages(admin:Admin){
  const data=await gql<{files:Page<{id:string;alt:string|null;fileStatus:string;__typename:string;image?:{url:string}|null}>}>(admin,
    "query ReelTapImages{files(first:50,query:\"media_type:IMAGE\",sortKey:CREATED_AT,reverse:true){nodes{__typename id alt fileStatus ... on MediaImage{image{url}}} pageInfo{hasNextPage endCursor}}}");
  return data.files.nodes.filter(f=>f.__typename==="MediaImage"&&f.fileStatus==="READY");
}

type Timing={product:string;start:number;end:number;x:number;y:number};
function readTiming(entry:Entry):Timing[]{
  try{return normalizeTiming(JSON.parse(getField(entry,"timing")||"[]"),JSON.parse(getField(entry,"products")||"[]"));}catch{return [];}
}
export async function productNames(admin:Admin,ids:string[]){
  if(!ids.length)return {};
  const r=await gql<{nodes:({id:string;title?:string}|null)[]}>(admin,"query ReelTapNames($ids:[ID!]!){nodes(ids:$ids){id ... on Product{title}}}",{ids});
  return Object.fromEntries(r.nodes.filter((n):n is {id:string;title?:string}=>Boolean(n)).map(n=>[n.id,n.title||"Product"]));
}
export async function smartVideos(admin:Admin,shop:string,kind:string,value:string){
  const rule=normalizeRule(kind,value);
  if(rule.kind==="manual")return [];
  const videos=await smartLibrary(admin);
  return smartSelect(videos,rule,rule.kind==="trending"?await trendingScores(shop):rule.kind==="best_selling"?await sellingScores(shop):{},rule.kind==="collection"?await collectionMembers(admin,rule.value,videos):[]);
}
export async function smartLibrary(admin:Admin){
  const videos:ReturnType<typeof videoView>[]=[];
  let cursor:string|null=null;
  for(let i=0;i<20;i++){
    const page=await listVideos(admin,cursor,100);
    videos.push(...page.nodes.map(videoView));
    if(!page.pageInfo.hasNextPage)break;
    if(i===19)throw new Error("Smart playlist library exceeds the current 2,000-record scan limit.");
    cursor=page.pageInfo.endCursor;
  }
  return videos;
}
async function trendingScores(shop:string){
  const engagement:Record<string,number>={};
    const r=await db.reelEvent.groupBy({by:["video","kind"],where:{shop,kind:{in:["open","add_to_cart"]},createdAt:{gte:new Date(Date.now()-7*86400000)}},_sum:{amount:true}});
    for(const row of r)engagement[row.video]=(engagement[row.video]||0)+(row._sum.amount||0)*(row.kind==="add_to_cart"?5:1);
  return engagement;
}
export async function refreshSmartPlaylists(admin:Admin,shop:string){
  let cursor:string|null=null,refreshed=0;
  let library:ReturnType<typeof videoView>[]|null=null, scores:Record<string,number>|null=null,sales:Record<string,number>|null=null;
  const memberships=new Map<string,string[]>();
  for(let i=0;i<4;i++){
    const page=await listPlaylists(admin,cursor);
    for(const entry of page.nodes){
      const p=playlistView(entry);
      if(p.rule==="manual")continue;
      library??=await smartLibrary(admin);
      if(p.rule==="trending")scores??=await trendingScores(shop);
      if(p.rule==="best_selling")sales??=await sellingScores(shop);
      if(p.rule==="collection"&&!memberships.has(p.ruleValue))memberships.set(p.ruleValue,await collectionMembers(admin,p.ruleValue,library));
      const ids=smartSelect(library,normalizeRule(p.rule,p.ruleValue),p.rule==="best_selling"?sales||{}:scores||{},memberships.get(p.ruleValue)||[]);
      if(JSON.stringify(ids)!==JSON.stringify(p.videos))await savePlaylist(admin,p.handle,p.title,ids,false,p.rule,p.ruleValue);
      refreshed++;
    }
    if(!page.pageInfo.hasNextPage)return refreshed;
    cursor=page.pageInfo.endCursor;
  }
  return refreshed;
}

export async function patchVideo(admin:Admin,id:string,values:Record<string,string>,publish?:boolean){
  const data=await gql<{metaobjectUpdate:Mutation}>(admin,"mutation PatchReelTap($id:ID!,$input:MetaobjectUpdateInput!){metaobjectUpdate(id:$id,metaobject:$input){metaobject{id} userErrors{message}}}",{id,input:{...(Object.keys(values).length?{fields:asFields(values)}:{}),...(publish===undefined?{}:{capabilities:{publishable:{status:publish?"ACTIVE":"DRAFT"}}})}});
  return check(data.metaobjectUpdate);
}
export async function setVideoState(admin:Admin,handle:string,publish:boolean){
  const entry=await find(admin,VIDEO,handle);
  if(!entry)throw new Error("Video no longer exists.");
  if(publish&&getField(entry,"platform")==="shopify"){
    const r=await gql<{node:{fileStatus?:string}|null}>(admin,"query ReadyVideo($id:ID!){node(id:$id){... on Video{fileStatus}}}",{id:getField(entry,"video_file")});
    if(r.node?.fileStatus!=="READY")throw new Error("Shopify video is not ready.");
  }
  const result=await patchVideo(admin,entry.id,{},publish);
  try{const products=videoView(entry).products;await syncProductIndex(admin,entry.id,products,products,publish);}catch{throw new Error("Publication state saved, but the product feed index needs repair. Rebuild it from Content health.");}
  return result;
}

async function sellingScores(shop:string){
  const rows=await db.reelSale.groupBy({by:["video"],where:{shop,createdAt:{gte:new Date(Date.now()-30*86400000)}},_sum:{quantity:true}});
  return Object.fromEntries(rows.map(row=>[row.video,row._sum.quantity||0]));
}

const PRODUCT_FEED="$app:reeltap_product_feed";
const indexLocks=new Map<string,Promise<void>>();
async function withProductLock(product:string,work:()=>Promise<void>){
  const prior=indexLocks.get(product)||Promise.resolve();
  const next=prior.catch(()=>{}).then(work);indexLocks.set(product,next);
  try{await next;}finally{if(indexLocks.get(product)===next)indexLocks.delete(product);}
}
async function writeProductIndex(admin:Admin,product:string,id:string,include:boolean){
  const handle=productFeedHandle(product);
  await withProductLock(product,async()=>{
    const existing=await find(admin,PRODUCT_FEED,handle);
    if(!existing&&!include)return;
    let previous:string[]=[];
    if(existing){try{const parsed:unknown=JSON.parse(getField(existing,"videos")||"[]");if(Array.isArray(parsed))previous=parsed.filter((x):x is string=>typeof x==="string");}catch{/* Repair invalid index. */}}
    const videos=mergeProductFeed(previous,id,include);
    if(existing&&JSON.stringify(previous)===JSON.stringify(videos))return;
    const result=await gql<{metaobjectUpsert:Mutation}>(admin,"mutation ReelTapProductFeed($handle:MetaobjectHandleInput!,$input:MetaobjectUpsertInput!){metaobjectUpsert(handle:$handle,metaobject:$input){metaobject{id} userErrors{message}}}",{handle:{type:PRODUCT_FEED,handle},input:{fields:asFields({product_key:handle,videos:JSON.stringify(videos)})}});
    check(result.metaobjectUpsert);
  });
}
async function syncProductIndex(admin:Admin,id:string,oldProducts:string[],newProducts:string[],published:boolean){
  for(const product of new Set([...oldProducts,...newProducts])){
    await writeProductIndex(admin,product,id,published&&newProducts.includes(product));
  }
}
export async function runProductIndexBatch(admin:Admin,after:string|null,query:string|null=null){
  const page=await listVideos(admin,after,20,query);
  let indexed=0;
  for(const entry of page.nodes){const video=videoView(entry);await syncProductIndex(admin,video.id,[],video.products,video.published);indexed++;}
  return {cursor:page.pageInfo.hasNextPage?page.pageInfo.endCursor:null,indexed};
}

export async function hasNativeFile(admin:Admin,id:string){return Boolean(await find(admin,VIDEO,handleFor("shopify",id)));}

async function collectionMembers(admin:Admin,collection:string,videos:ReturnType<typeof videoView>[]){
  const check=await gql<{collection:{id:string}|null}>(admin,"query ReelTapCollection($id:ID!){collection(id:$id){id}}",{id:collection});
  if(!check.collection)throw new Error("Collection is unavailable.");
  const ids=[...new Set(videos.filter(v=>v.published).flatMap(v=>v.products))],members:string[]=[];
  for(let i=0;i<ids.length;i+=100){
    const result=await gql<{nodes:({id:string;inCollection?:boolean}|null)[]}>(admin,"query ReelTapCollectionMembership($ids:[ID!]!,$collection:ID!){nodes(ids:$ids){id ... on Product{inCollection(id:$collection)}}}",{ids:ids.slice(i,i+100),collection});
    for(const item of result.nodes)if(item?.inCollection)members.push(item.id);
  }
  return members;
}

/** Resolve the actual saved reference order, independently of library pagination. */
export async function playlistVideos(admin:Admin,handle:string){
  const playlist=await getPlaylist(admin,handle);
  if(!playlist)throw new Error("Playlist no longer exists.");
  const ids=[...new Set(playlist.videos.filter(id=>/^gid:\/\/shopify\/Metaobject\/\d+$/.test(id)))].slice(0,25);
  if(!ids.length)return [];
  const result=await gql<{nodes:(Entry&{type:string}|null)[]}>(admin,"query ReelTapPlaylistPreview($ids:[ID!]!){nodes(ids:$ids){... on Metaobject{type "+fields+"}}}",{ids});
  const byId=new Map(result.nodes.filter((entry):entry is Entry&{type:string}=>Boolean(entry&&typeof entry.type==="string"&&(entry.type===VIDEO||/^app--\d+--reeltap_video$/.test(entry.type))&&/^(shopify|instagram|tiktok)-[a-f0-9]{32}$/.test(entry.handle))).map(entry=>[entry.id,videoView(entry)]));
  return ids.flatMap(id=>{const entry=byId.get(id);return entry?.published?[entry]:[];});
}
