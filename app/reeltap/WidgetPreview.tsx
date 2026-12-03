import {useFetcher} from "react-router";
import type {ReactNode} from "react";
import {useEffect,useRef,useState} from "react";
type Data={error?:string;handle?:string;title?:string;platform?:string;original?:string;captions?:string;preview?:{url:string;cover:string};products?:string[]};
export default function WidgetPreview({video,title,children}:{video:string;title:string;children:ReactNode}){
 const f=useFetcher<Data>(),dialog=useRef<HTMLDialogElement>(null),[opened,setOpened]=useState(false);
 const open=()=>{setOpened(true);dialog.current?.showModal();f.load("/app/widget-preview/"+encodeURIComponent(video));};
 const close=()=>{dialog.current?.close();setOpened(false);};
 const data=f.data?.handle===video?f.data:undefined;
 const track=useRef<HTMLTrackElement>(null);
 useEffect(()=>{const node=track.current;if(!opened||!node||!data?.captions)return;const url=URL.createObjectURL(new Blob([data.captions],{type:"text/vtt"}));node.src=url;return()=>{node.removeAttribute("src");URL.revokeObjectURL(url);};},[opened,data?.captions,f.state]);
 return <><button type="button" className="rt-widget-preview-trigger" aria-label={"Preview "+title} onClick={open}>{children}</button><dialog ref={dialog} className="rt-admin-dialog rt-preview-dialog" aria-label={"Preview "+title} onClose={()=>setOpened(false)}><div className="rt-section-head"><h2>{title}</h2><button className="rt-icon-button" type="button" aria-label="Close preview" onClick={close}>×</button></div>{opened&&(f.state!=="idle"?<s-spinner accessibilityLabel="Loading preview"/>:data?<><div className="rt-preview-media">{data.preview?.url?<video controls playsInline preload="metadata" src={data.preview.url} poster={data.preview.cover||undefined}><track ref={track} kind="captions" label="Captions"/></video>:<>{data.preview?.cover&&<img alt="" src={data.preview.cover}/>}<s-paragraph>{data.platform==="shopify"?"Native video is not ready.":"Playback is hosted by the social provider."}</s-paragraph>{data.original&&<s-link href={data.original} target="_blank">Open original</s-link>}</>}</div><s-heading>Tagged products</s-heading>{data.products?.length?<ul className="rt-preview-product-list">{data.products.map((p,i)=><li key={i}>{p}</li>)}</ul>:<s-paragraph>No tagged products.</s-paragraph>}<s-paragraph>Read-only content preview. Test cart and theme appearance in Shopify&apos;s theme editor.</s-paragraph></>:<s-banner tone="warning">{f.data?.error||"Preview unavailable."}</s-banner>)}</dialog></>;
}
