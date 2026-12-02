import {gql,type Admin} from "./shopify-content.server";
import {normalizeWidget,validPresetHandle} from "./widget.mjs";
const TYPE="$app:reeltap_widget";
type Entry={id:string;handle:string;fields:{key:string;value:string|null}[]};
const fields="id handle fields{key value}";
function view(entry:Entry){
  const value=(key:string)=>entry.fields.find(f=>f.key===key)?.value||"";
  return {id:entry.id,handle:entry.handle,title:value("title"),settings:normalizeWidget(JSON.parse(value("config")||"{}"))};
}
export async function listWidgets(admin:Admin){
  const data=await gql<{metaobjects:{nodes:Entry[];pageInfo:{hasNextPage:boolean}}}>(admin,"query ReelTapWidgets{metaobjects(type:\"$app:reeltap_widget\",first:50){nodes{"+fields+"} pageInfo{hasNextPage}}}");
  return {items:data.metaobjects.nodes.map(view),more:data.metaobjects.pageInfo.hasNextPage};
}
async function find(admin:Admin,handle:string){
  if(!validPresetHandle(handle))throw new Error("Use a lowercase handle with letters, numbers and hyphens.");
  return (await gql<{metaobjectByHandle:Entry|null}>(admin,"query ReelTapWidget($handle:MetaobjectHandleInput!){metaobjectByHandle(handle:$handle){"+fields+"}}",{handle:{type:TYPE,handle}})).metaobjectByHandle;
}
export async function saveWidget(admin:Admin,handle:string,title:string,config:unknown,isNew:boolean){
  const existing=await find(admin,handle);
  title=title.trim();if(!title||title.length>100||/[\r\n]/.test(title))throw new Error("Enter a preset name.");
  const settings=normalizeWidget(config),fields=[{key:"title",value:title},{key:"config",value:JSON.stringify(settings)}];
  if(isNew&&existing)throw new Error("Preset handle is already used.");
  if(!isNew&&!existing)throw new Error("Preset no longer exists.");
  const result=existing?await gql<{metaobjectUpdate:{userErrors:{message:string}[]}}>(admin,"mutation WidgetUpdate($id:ID!,$input:MetaobjectUpdateInput!){metaobjectUpdate(id:$id,metaobject:$input){userErrors{message}}}",{id:existing.id,input:{fields}}).then(r=>r.metaobjectUpdate):await gql<{metaobjectCreate:{userErrors:{message:string}[]}}>(admin,"mutation WidgetCreate($input:MetaobjectCreateInput!){metaobjectCreate(metaobject:$input){userErrors{message}}}",{input:{type:TYPE,handle,fields}}).then(r=>r.metaobjectCreate);
  if(result.userErrors.length)throw new Error(result.userErrors.map(e=>e.message).join("; "));
}
export async function removeWidget(admin:Admin,handle:string){
  const existing=await find(admin,handle);if(!existing)return;
  const data=await gql<{metaobjectDelete:{userErrors:{message:string}[]}}>(admin,"mutation WidgetDelete($id:ID!){metaobjectDelete(id:$id){userErrors{message}}}",{id:existing.id});
  if(data.metaobjectDelete.userErrors.length)throw new Error(data.metaobjectDelete.userErrors[0].message);
}
