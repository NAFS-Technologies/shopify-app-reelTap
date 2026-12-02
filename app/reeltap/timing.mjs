export function normalizeTiming(input,products){
  if(!Array.isArray(input)||input.length>30)throw new Error("Choose up to 30 timed product appearances.");
  return input.map(t=>{
    if(!t||!products.includes(t.product)||!Number.isFinite(t.start)||!Number.isFinite(t.end)||t.start<0||t.end<=t.start||t.end>3600)throw new Error("Each cue must reference a tagged product and have valid start/end seconds.");
    if(!Number.isFinite(t.x)||!Number.isFinite(t.y)||t.x<8||t.x>92||t.y<8||t.y>80)throw new Error("Hotspot coordinates must be within the visible video area.");
    return {product:t.product,start:t.start,end:t.end,x:t.x,y:t.y};
  });
}
function seconds(value){
  const m=value.match(/^(?:(\d{2}):)?(\d{2}):(\d{2})\.(\d{3})$/);
  if(!m||Number(m[2])>59||Number(m[3])>59)return NaN;
  return Number(m[1]||0)*3600+Number(m[2])*60+Number(m[3])+Number(m[4])/1000;
}
export function parseCaptions(input){
  if(typeof input!=="string"||input.length>20000)throw new Error("Caption file must be at most 20,000 characters.");
  if(!input.trim())return [];
  const text=input.replace(/\r\n?/g,"\n").replace(/^\uFEFF/,"").trim();
  const blocks=text.split(/\n{2,}/);
  if(blocks[0].trim()!=="WEBVTT")throw new Error("Captions must start with WEBVTT followed by a blank line.");
  const cues=[];
  for(const block of blocks.slice(1)){
    if(/^NOTE(?:\s|$)/.test(block))continue;
    const lines=block.split("\n");
    const line=lines[0].includes("-->")?0:1;
    const pair=lines[line]?.match(/^(\S+)\s+-->\s+(\S+)(?:\s.*)?$/);
    const start=pair?seconds(pair[1]):NaN,end=pair?seconds(pair[2]):NaN;
    const caption=lines.slice(line+1).join("\n").trim();
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>3600||!caption||caption.length>500||/[<>]/.test(caption))throw new Error("Use plain-text WebVTT cues with valid timestamps and no HTML.");
    cues.push({start,end,text:caption});
  }
  if(cues.length>300)throw new Error("Use at most 300 caption cues.");
  return cues;
}
