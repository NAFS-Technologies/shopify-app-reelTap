import {useState,useRef,useEffect} from "react";
import {useAppBridge} from "@shopify/app-bridge-react";
import {useFetcher} from "react-router";
import {sampleTimes,coverScore} from "./frames.mjs";
type Frame={time:number;url:string;blob:Blob;score:number};
type Product={id:string;title:string;reason:string};
function eventOnce(video:HTMLVideoElement,event:string,signal:AbortSignal,trigger:()=>void){
  return new Promise<void>((resolve,reject)=>{
    const finish=(error?:Error)=>{clearTimeout(timer);video.removeEventListener(event,success);video.removeEventListener("error",fail);signal.removeEventListener("abort",abort);error?reject(error):resolve();};
    const success=()=>finish(),fail=()=>finish(new Error("Cannot decode this video.")),abort=()=>finish(new Error("Cancelled")),timer=setTimeout(()=>finish(new Error("Video decoding timed out.")),12000);
    video.addEventListener(event,success,{once:true});video.addEventListener("error",fail,{once:true});signal.addEventListener("abort",abort,{once:true});
    if(signal.aborted)abort();else trigger();
  });
}
export default function FrameStudio({handle,vision,products,onCover,onProduct}:{handle:string;vision:boolean;products:string[];onCover:(id:string)=>void;onProduct:(p:Product)=>void}){
  const shopify=useAppBridge(),f=useFetcher<{error:string;description?:string;suggestions?:Product[]}>();
  const [file,setFile]=useState<File|null>(null),[frames,setFrames]=useState<Frame[]>([]),[selected,setSelected]=useState(0),[rights,setRights]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const controller=useRef<AbortController|null>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  async function sample(){
    if(!file||busy)return;const ctl=new AbortController();controller.current=ctl;const signal=ctl.signal;
    setBusy(true);setMessage("");setFrames([]);
    const video=document.createElement("video"),url=URL.createObjectURL(file);video.preload="metadata";video.muted=true;video.playsInline=true;
    try{
      if(file.size>250*1024*1024||!file.type.startsWith("video/"))throw new Error("Choose a supported original video up to 250 MB.");
      await eventOnce(video,"loadedmetadata",signal,()=>{video.src=url;});
      const canvas=document.createElement("canvas"),small=document.createElement("canvas");
      const scale=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.max(2,Math.round(video.videoWidth*scale));canvas.height=Math.max(2,Math.round(video.videoHeight*scale));small.width=64;small.height=64;
      const ctx=canvas.getContext("2d"),measure=small.getContext("2d");if(!ctx||!measure)throw new Error("Canvas unavailable.");
      const result:Frame[]=[];
      for(const time of sampleTimes(video.duration)){
        await eventOnce(video,"seeked",signal,()=>{video.currentTime=time;});
        ctx.drawImage(video,0,0,canvas.width,canvas.height);measure.drawImage(video,0,0,64,64);
        const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",.8));if(!blob||blob.size>700000)continue;
        result.push({time,url:canvas.toDataURL("image/jpeg",.8),blob,score:coverScore(measure.getImageData(0,0,64,64).data,64,64)});
      }
      if(!result.length)throw new Error("No usable frames decoded.");
      if(!signal.aborted){setFrames(result);setSelected(result.reduce((best,item,i)=>item.score>result[best].score?i:best,0));}
    }catch(e){if(!signal.aborted)setMessage(e instanceof Error?e.message:"Frame sampling failed.");}
    finally{video.removeAttribute("src");video.load();URL.revokeObjectURL(url);if(!signal.aborted)setBusy(false);}
  }
  async function upload(){
    if(!frames[selected]||busy)return;const ctl=new AbortController();controller.current=ctl;setBusy(true);setMessage("");
    async function post<T>(data:Record<string,string>):Promise<T>{
      const response=await fetch("/app/cover-upload",{method:"POST",headers:{Authorization:"Bearer "+await shopify.idToken()},body:new URLSearchParams({...data,handle}),signal:ctl.signal}),json=await response.json();
      if(!response.ok||json.error)throw new Error(json.error||"Cover upload failed.");return json as T;
    }
    try{
      const blob=frames[selected].blob,target=await post<{ticket:string;url:string;parameters:{name:string;value:string}[]}>({intent:"begin",size:String(blob.size)});
      const body=new FormData();for(const p of target.parameters)body.append(p.name,p.value);body.append("file",blob,"cover.jpg");
      if(!(await fetch(target.url,{method:"POST",body,credentials:"omit",signal:ctl.signal})).ok)throw new Error("Shopify upload failed.");
      for(let i=0;i<20;i++){const result=await post<{id:string;ready:boolean}>({intent:"finish",ticket:target.ticket});if(result.ready){onCover(result.id);setMessage("Cover selected. Save the video to publish the change.");return;}await new Promise(resolve=>setTimeout(resolve,2000));}
      setMessage("Shopify is still processing. Select the cover later from Shopify Files.");
    }catch(e){if(!ctl.signal.aborted)setMessage(e instanceof Error?e.message:"Cover upload failed.");}finally{if(!ctl.signal.aborted)setBusy(false);}
  }
  function analyze(){const body=new FormData();body.append("handle",handle);body.append("rights","yes");for(const frame of frames)body.append("frame",frame.blob,"frame.jpg");f.submit(body,{method:"POST",encType:"multipart/form-data",action:"/app/ai-frames"});}
  return <s-section heading="Frame studio"><s-stack gap="base"><s-paragraph>Sample six frames locally from the original video. The suggested cover favors visible detail and balanced exposure; you decide which frame to use.</s-paragraph><label>Original video <input type="file" accept="video/*" disabled={busy} onChange={e=>{setFile(e.currentTarget.files?.[0]||null);setFrames([]);setRights(false);}}/></label><s-button disabled={!file||busy} onClick={sample}>Sample frames</s-button>
  {frames.length>0&&<><div className="rt-library-grid">{frames.map((item,i)=><button key={item.time} type="button" aria-pressed={selected===i} onClick={()=>setSelected(i)} style={{border:selected===i?"2px solid #008060":"1px solid #aaa",background:"#fff",borderRadius:8,padding:4}}><img src={item.url} alt={"Frame at "+item.time.toFixed(1)+" seconds"} style={{width:"100%",height:110,objectFit:"contain"}}/><span>{item.time.toFixed(1)}s {selected===i?"· Selected":""}</span></button>)}</div><s-button disabled={busy} onClick={upload}>Use selected frame as cover</s-button>{vision&&<><s-checkbox label="I authorize sending these sampled frames to the AI provider." checked={rights} onChange={e=>setRights(e.currentTarget.checked)}/><s-button disabled={!rights||busy||f.state!=="idle"} onClick={analyze}>Analyze all sampled frames</s-button></>}</>}
  {message&&<s-banner tone="info">{message}</s-banner>}{f.data?.error&&<s-banner tone="warning">{f.data.error}</s-banner>}{f.data?.description&&<s-text>{f.data.description}</s-text>}{f.data?.suggestions?.map(p=><s-stack key={p.id} direction="inline" gap="base"><s-text>{p.title} · {p.reason}</s-text><s-button disabled={products.includes(p.id)||products.length>=10} onClick={()=>onProduct(p)}>Add product</s-button></s-stack>)}</s-stack></s-section>;
}
