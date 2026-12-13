import type {CSSProperties} from "react";

const colors=["surface","ink","action","actionInk"] as const;
const radii=["actionRadius","panelRadius"] as const;
const families=["bodyFont","headingFont"] as const;
type ThemeValues=Record<(typeof colors|typeof radii|typeof families)[number],string>;
export type StoreTheme=ThemeValues & {bodyFile:string;headingFile:string};

export function storefrontUrl(value:unknown){
  if(typeof value!=="string")return null;
  try{
    const url=new URL(value);
    return url.protocol==="https:"&&!url.username&&!url.password&&!url.port?url:null;
  }catch{return null;}
}

export function parseStoreTheme(value:unknown,fonts:unknown,origin:string):StoreTheme|null{
  if(!value||typeof value!=="object")return null;
  const record=value as Record<string,unknown>;
  if(!colors.every(key=>typeof record[key]==="string"&&/^#[0-9a-f]{6}$/i.test(record[key])))return null;
  if(!radii.every(key=>typeof record[key]==="string"&&/^\d{1,3}(?:\.\d{1,3})?(?:px|rem)$/.test(record[key])))return null;
  if(!families.every(key=>typeof record[key]==="string"&&/^[\p{L}\p{N} ,_'".-]{1,160}$/u.test(record[key])))return null;
  const getFont=(name:string)=>{
    const url=storefrontUrl((fonts as Record<string,unknown>|null)?.[name]);
    return url&&(url.origin===origin||["cdn.shopify.com","fonts.shopifycdn.com"].includes(url.hostname))&&/\.woff2?$/i.test(url.pathname)?url.href:"";
  };
  const validated=Object.fromEntries([...colors,...radii,...families].map(key=>[key,record[key]])) as ThemeValues;
  return {...validated,bodyFile:getFont("body"),headingFile:getFont("heading")};
}

export function themePreviewStyle(theme:StoreTheme|null):CSSProperties|undefined{
  if(!theme)return;
  const body=theme.bodyFile?"ReelTapPreviewBody, "+theme.bodyFont:theme.bodyFont;
  const heading=theme.headingFile?"ReelTapPreviewHeading, "+theme.headingFont:theme.headingFont;
  return {
    "--rt-theme-surface":theme.surface,"--rt-theme-ink":theme.ink,
    "--rt-theme-action":theme.action,"--rt-theme-action-ink":theme.actionInk,
    "--rt-theme-action-radius":theme.actionRadius,"--rt-theme-panel-radius":theme.panelRadius,
    "--rt-theme-body-font":body,"--rt-theme-heading-font":heading,
  } as CSSProperties;
}

export function registerPreviewFonts(theme:StoreTheme){
  const fonts=[["ReelTapPreviewBody",theme.bodyFile],["ReelTapPreviewHeading",theme.headingFile]]
    .filter(([,url])=>url)
    .map(([family,url])=>new FontFace(family,"url("+JSON.stringify(url)+")",{weight:"100 900",display:"swap"}));
  for(const font of fonts)document.fonts.add(font);
  return()=>{for(const font of fonts)document.fonts.delete(font);};
}
