export function presetHandle(title,suffix=""){
 const slug=String(title||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,50).replace(/-+$/,"");
 const tail=String(suffix).toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,10);
 return (slug||"widget")+(tail?"-"+tail:"");
}
export function shiftItem(items,from,to){
 if(!Array.isArray(items)||!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=items.length||to>=items.length)return [...items];
 const copy=[...items],item=copy.splice(from,1)[0];copy.splice(to,0,item);return copy;
}
export function timeBuckets(end,days=28,count=7){
 if(!Number.isInteger(days)||days<1||!Number.isInteger(count)||count<1||count>days||!Number.isFinite(new Date(end).getTime()))throw new Error("Invalid reporting interval.");
 const last=new Date(end);last.setUTCHours(0,0,0,0);
 const start=last.getTime()-days*86400000;
 return Array.from({length:count},(_,i)=>({start:new Date(start+Math.floor(days*i/count)*86400000),end:new Date(start+Math.floor(days*(i+1)/count)*86400000)}));
}
export function moveCue(cue,delta,duration,mode="move"){
 const max=Math.min(3600,Number(duration));
 if(!Number.isFinite(max)||max<=0||!Number.isFinite(delta)||!Number.isFinite(cue.start)||!Number.isFinite(cue.end)||cue.start<0||cue.end<=cue.start||cue.end>max)return {...cue};
 const round=v=>Math.round(v*10)/10,min=Math.min(.1,max,cue.end-cue.start);
 if(mode==="start")return {...cue,start:Math.min(cue.end-min,Math.max(0,round(cue.start+delta)))};
 if(mode==="end")return {...cue,end:Math.min(max,Math.max(cue.start+min,round(cue.end+delta)))};
 const start=Math.min(max-(cue.end-cue.start),Math.max(0,round(cue.start+delta)));
 return {...cue,start,end:Math.min(max,start+(cue.end-cue.start))};
}

export function fitMedia(width,height,videoWidth,videoHeight){
 if(![width,height,videoWidth,videoHeight].every(v=>Number.isFinite(v)&&v>0))return {x:0,y:0,width:Math.max(1,width||1),height:Math.max(1,height||1)};
 const scale=Math.min(width/videoWidth,height/videoHeight),w=videoWidth*scale,h=videoHeight*scale;
 return {x:(width-w)/2,y:(height-h)/2,width:w,height:h};
}

export function cueAtPlayhead(time,duration,product){
 if(!Number.isFinite(time)||!Number.isFinite(duration)||duration<=0||!product)return null;
 const endLimit=Math.min(3600,duration),start=Math.min(Math.max(0,Math.round(time*10)/10),Math.max(0,endLimit-.1));
 if(endLimit<=start)return null;
 return {product,start,end:Math.min(endLimit,start+5),x:50,y:40};
}
export function trimAtPlayhead(cue,time,duration,edge){
 if(!Number.isFinite(time))return {...cue};
 return moveCue(cue,time-cue[edge],duration,edge);
}

export function widgetDraftSignature(title,handle,settings){return JSON.stringify([title,handle,settings]);}
export function previewSelection(playlist,defaultVideos,selection){
 if(!playlist)return {state:defaultVideos.length?"ready":"empty",videos:defaultVideos};
 if(!selection||selection.playlist!==playlist)return {state:"loading",videos:[]};
 if(selection.error)return {state:"error",videos:[]};
 return {state:selection.videos.length?"ready":"empty",videos:selection.videos};
}
