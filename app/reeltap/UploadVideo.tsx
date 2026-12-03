import {useState,useRef,useEffect} from "react";
import {useAppBridge} from "@shopify/app-bridge-react";
import {useRevalidator} from "react-router";
export default function UploadVideo(){
  const shopify=useAppBridge(), revalidator=useRevalidator();
  const [file,setFile]=useState<File|null>(null),[title,setTitle]=useState(""),[busy,setBusy]=useState(false),[status,setStatus]=useState(""),[error,setError]=useState(""),[ticket,setTicket]=useState("");
  const cancel=useRef<AbortController|null>(null);
  useEffect(()=>()=>cancel.current?.abort(),[]);
  async function post<T>(data:Record<string,string>,signal:AbortSignal):Promise<T>{
    const form=new URLSearchParams(data);
    const res=await fetch("/app/upload",{method:"POST",headers:{Authorization:"Bearer "+await shopify.idToken()},body:form,signal});
    const json=await res.json();
    if(!res.ok||json.error)throw new Error(json.error||"Request failed.");
    return json as T;
  }
  async function run(resume=false){
    if(busy||(!file&&!resume))return;
    const controller=new AbortController();cancel.current=controller;
    const signal=controller.signal;
    setBusy(true);setError("");
    try{
      let current=ticket;
      if(!resume&&file){
        setStatus("Preparing upload…");
        const target=await post<{ticket:string;url:string;parameters:{name:string;value:string}[]}>({intent:"begin",name:file.name,mime:file.type,size:String(file.size)},signal);
        const form=new FormData();for(const p of target.parameters)form.append(p.name,p.value);form.append("file",file);
        setStatus("Uploading directly to Shopify…");
        const response=await fetch(target.url,{method:"POST",body:form,signal});
        if(!response.ok)throw new Error("Upload to Shopify failed.");
        setStatus("Registering video…");
        await post({intent:"finish",ticket:target.ticket,title},signal);current=target.ticket;setTicket(current);
      }
      setStatus("Shopify is processing the video…");
      for(let i=0;i<30;i++){
        if(signal.aborted)return;
        const result=await post<{ready:boolean}>({intent:"status",ticket:current,title},signal);
        if(result.ready){setStatus("Video imported as a draft.");setTicket("");setFile(null);revalidator.revalidate();return;}
        await new Promise(resolve=>setTimeout(resolve,3000));
      }
      setStatus("Still processing. Check again or import the video later from Shopify Files.");
    }catch(e){if(!signal.aborted){setStatus("");setError(e instanceof Error?e.message:"Upload failed.");}}
    finally{if(cancel.current===controller){cancel.current=null;setBusy(false);}}
  }
  return <s-section heading="Upload a video">
    <s-paragraph>MP4, MOV or WebM · Up to 250 MB</s-paragraph>
    <s-stack direction="block" gap="base">
      <label className="rt-upload-area"><span aria-hidden="true">↑</span><strong>{file?file.name:"Choose a video"}</strong><small>{file?(file.size/1048576).toFixed(1)+" MB":"Upload from your device"}</small><input type="file" accept="video/mp4,video/quicktime,video/webm" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]||null);setTicket("");}}/></label>
      <s-text-field label="Title" value={title} disabled={busy} onInput={e=>setTitle(e.currentTarget.value)}/>
      <s-stack direction="inline" gap="base"><s-button variant="primary" disabled={busy||!file} onClick={()=>run()}>{busy?"Uploading…":"Upload video"}</s-button>{busy&&<s-button onClick={()=>{cancel.current?.abort();cancel.current=null;setBusy(false);setStatus("Stopped. If Shopify has already received the video, check Shopify Files before retrying.");}}>Stop waiting</s-button>}</s-stack>
      {ticket&&!busy&&<s-button onClick={()=>run(true)}>Check processing status</s-button>}
      {status&&<div className="rt-upload-status" role="status">{busy&&<s-spinner accessibilityLabel="Upload in progress"/>}<span>{status}</span>{!busy&&!file&&!ticket&&<s-link href="/app/videos?status=draft">View drafts</s-link>}</div>}{error&&<s-banner tone="critical">{error}</s-banner>}
    </s-stack>
  </s-section>;
}
