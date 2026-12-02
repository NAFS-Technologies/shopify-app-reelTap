export function vttFromSegments(segments){
  if(!Array.isArray(segments))throw new Error("The selected provider did not return timed captions.");
  const stamp=s=>{const ms=Math.round(s*1000);return String(Math.floor(ms/3600000)).padStart(2,"0")+":"+String(Math.floor(ms/60000)%60).padStart(2,"0")+":"+String(Math.floor(ms/1000)%60).padStart(2,"0")+"."+String(ms%1000).padStart(3,"0");};
  const cues=[];
  for(const segment of segments){
    const {start,end,text}=segment||{};
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end>3600||typeof text!=="string")continue;
    const clean=text.replace(/[<>&]/g," ").replace(/\s+/g," ").trim().slice(0,500);
    if(!clean||Math.round(end*1000)<=Math.round(start*1000))continue;
    const cue=stamp(start)+" --> "+stamp(end)+"\n"+clean;
    if(("WEBVTT\n\n"+[...cues,cue].join("\n\n")).length>20000||cues.length>=300)break;
    cues.push(cue);
  }
  if(!cues.length)throw new Error("No valid caption segments returned.");
  return "WEBVTT\n\n"+cues.join("\n\n");
}
export function extractVisionText(response){
  if(response?.status&&response.status!=="completed")throw new Error("The vision request was incomplete.");
  const text=(Array.isArray(response?.output)?response.output:[]).filter(item=>item?.type==="message").flatMap(item=>Array.isArray(item.content)?item.content:[]).filter(c=>c?.type==="output_text"&&typeof c.text==="string").map(c=>c.text).join(" ").replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,2000);
  if(!text)throw new Error("No usable product descriptions were returned.");
  return text;
}
