import {useState} from "react";
import {useFetcher} from "react-router";
type Item={id:string;title:string;cover:string;handle?:string};
type Data={files?:Item[];videos?:Item[];pageInfo:{hasNextPage:boolean;endCursor:string|null}};
export default function MediaPicker({kind,onSelect}:{kind:"image"|"video"|"library";onSelect:(item:Item)=>void}){
  const fetcher=useFetcher<Data>(),[q,setQ]=useState(""),[applied,setApplied]=useState("");
  const items=fetcher.data?.files||fetcher.data?.videos||[];
  const load=(search:string,after?:string)=>fetcher.load("/app/library-data?"+new URLSearchParams({resource:kind==="library"?"videos":"files",kind,q:search,...(after?{after}:{})}));
  return <s-stack direction="block" gap="base">
    <s-text-field label={kind==="library"?"Search video library":"Search Shopify Files by filename"} value={q} onInput={e=>setQ(e.currentTarget.value)}/>
    <s-button disabled={fetcher.state!=="idle"} onClick={()=>{setApplied(q);load(q);}}>{fetcher.data?"Search":"Browse"}</s-button>
    {fetcher.state!=="idle"&&!fetcher.data&&<div className="rt-media-skeleton" role="status" aria-label="Loading media">{[0,1,2,3,4,5].map(i=><span key={i}/>)}</div>}{fetcher.state!=="idle"&&fetcher.data&&<s-spinner accessibilityLabel="Updating media"/>}
    {fetcher.data&&<><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(110px,1fr))",gap:12}}>{items.map(item=><s-box key={item.id} padding="small" borderWidth="base" borderRadius="base"><s-stack gap="small">{item.cover?<img src={item.cover} alt="" loading="lazy" style={{width:"100%",aspectRatio:"1",objectFit:"cover",borderRadius:6}}/>:<s-box background="subdued" padding="base"><s-text>Video</s-text></s-box>}<s-text>{item.title}</s-text><s-button accessibilityLabel={"Select "+item.title} onClick={()=>onSelect(item)}>Select</s-button></s-stack></s-box>)}</div>
    {!items.length&&<s-paragraph>No matching media on this page.</s-paragraph>}
    {fetcher.data.pageInfo.hasNextPage&&fetcher.data.pageInfo.endCursor&&<s-button disabled={fetcher.state!=="idle"} onClick={()=>load(applied,fetcher.data!.pageInfo.endCursor!)}>Next page</s-button>}</>}
  </s-stack>;
}
