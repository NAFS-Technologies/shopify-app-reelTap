export const widgetLayouts=["carousel","gallery","feed","stories","floating","banner","reviews","look","sticky","hero","recent","pdp"];
export const widgetDefaults={heading:"Watch & Shop",layout:"carousel",mobile:"2.25",desktop:"5.25",radius:12,gap:12,padding:16,maxWidth:1440,ratio:"9/16",accent:"#171717",background:"#ffffff",text:"#171717",limit:12,playlist:"",autoplay:true,previews:false,showTitle:true,showCTA:false,autoNext:false,experiment:false,prefetch:false,miniplayer:false,assisted:false,cartAdapter:"dawn",heroMotion:false,inheritTheme:false};
export const contrast=(a,b)=>{
  const lum=x=>{const n=x.slice(1).match(/.{2}/g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return n[0]*.2126+n[1]*.7152+n[2]*.0722;};
  const values=[lum(a),lum(b)].sort((x,y)=>y-x);return (values[0]+.05)/(values[1]+.05);
};
export function normalizeWidget(input){
  if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("Invalid widget settings.");
  const s={...widgetDefaults,...input};
  const enumValue=(key,allowed)=>{if(!allowed.includes(s[key]))throw new Error("Invalid "+key);return s[key];};
  const number=(key,min,max)=>{if(!Number.isInteger(s[key])||s[key]<min||s[key]>max)throw new Error("Invalid "+key);return s[key];};
  const color=key=>{if(typeof s[key]!=="string"||!/^#[0-9a-f]{6}$/i.test(s[key]))throw new Error("Invalid "+key+" color");return s[key].toLowerCase();};
  const bool=key=>{if(typeof s[key]!=="boolean")throw new Error("Invalid "+key);return s[key];};
  if(typeof s.heading!=="string"||s.heading.length>100||/[\r\n]/.test(s.heading))throw new Error("Use a heading of up to 100 characters.");
  if(typeof s.playlist!=="string"||!/^([a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(s.playlist)||s.playlist.length>64)throw new Error("Choose a valid playlist handle.");
  const accent=color("accent"),background=color("background"),text=color("text");
  if(contrast(text,background)<4.5)throw new Error("Text and background need a contrast ratio of at least 4.5:1.");
  return {heading:s.heading,layout:enumValue("layout",widgetLayouts),mobile:enumValue("mobile",["1.25","2","2.25","3.25","4"]),desktop:enumValue("desktop",["3.25","4","5.25","6","8"]),radius:number("radius",0,24),gap:number("gap",4,24),padding:number("padding",0,48),maxWidth:number("maxWidth",320,1920),ratio:enumValue("ratio",["9/16","3/4","1/1","16/9"]),accent,background,text,accentText:contrast(accent,"#ffffff")>=4.5?"#ffffff":"#000000",limit:number("limit",1,25),playlist:s.playlist,autoplay:bool("autoplay"),previews:bool("previews"),showTitle:bool("showTitle"),showCTA:bool("showCTA"),autoNext:bool("autoNext"),experiment:bool("experiment"),prefetch:bool("prefetch"),miniplayer:bool("miniplayer"),assisted:bool("assisted"),cartAdapter:enumValue("cartAdapter",["dawn","events","custom"]),heroMotion:bool("heroMotion"),inheritTheme:bool("inheritTheme")};
}
export function validPresetHandle(handle){return typeof handle==="string"&&handle.length<=64&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(handle);}

export function validateWidgetDraft(title,handle,input){
  try{
    if(typeof title!=="string"||!title.trim()||title.trim().length>100||/[\r\n]/.test(title.trim()))throw new Error("Enter a widget name of up to 100 characters on one line.");
    if(!validPresetHandle(handle))throw new Error("Use a lowercase preset handle with letters, numbers and hyphens.");
    return {settings:normalizeWidget(input),error:""};
  }catch(error){return {settings:null,error:error instanceof Error?error.message:"Invalid widget settings."};}
}
