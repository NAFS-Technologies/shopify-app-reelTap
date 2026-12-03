import {parseCaptions} from "./timing.mjs";
export function readCaptionRows(source){
 try{return parseCaptions(source).map(cue=>({start:String(cue.start),end:String(cue.end),text:cue.text}));}catch{return null;}
}
export function captionTimestamp(value){
 const text=String(value);
 if(!/^\d+(?:\.\d{1,3})?$/.test(text)||!Number.isFinite(Number(text))||Number(text)>3600)return "invalid";
 const ms=Math.round(Number(text)*1000);
 return String(Math.floor(ms/3600000)).padStart(2,"0")+":"+String(Math.floor(ms/60000)%60).padStart(2,"0")+":"+String(Math.floor(ms/1000)%60).padStart(2,"0")+"."+String(ms%1000).padStart(3,"0");
}
export function writeCaptionRows(rows){
 if(!rows.length)return "";
 return "WEBVTT\n\n"+rows.map(c=>captionTimestamp(c.start)+" --> "+captionTimestamp(c.end)+"\n"+c.text.replace(/\r\n?/g,"\n")).join("\n\n");
}
export function captionDraftError(source){
 try{parseCaptions(source);return "";}catch(e){return e instanceof Error?e.message:"Invalid captions.";}
}
