import {useState} from "react";
import {readCaptionRows,writeCaptionRows,captionDraftError} from "./caption-drafts.mjs";
type Row={start:string;end:string;text:string};
function draft(source:string){return {source,rows:readCaptionRows(source) as Row[]|null};}
export default function CaptionEditor({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const [state,setState]=useState(()=>draft(value));
 if(value!==state.source)setState(draft(value));
 const rows=state.rows,error=captionDraftError(value);
 const apply=(next:Row[])=>{const source=writeCaptionRows(next);setState({source,rows:next});onChange(source);};
 const update=(index:number,patch:Partial<Row>)=>{if(rows)apply(rows.map((row,i)=>i===index?{...row,...patch}:row));};
 const end=rows?.length?Number(rows[rows.length-1].end):0,start=Number.isFinite(end)?Math.min(3599,Math.max(0,end)):0;
 return <s-stack gap="base">{rows!==null?<><div className="rt-section-head"><h3>{rows.length} caption{rows.length===1?"":"s"}</h3><s-button disabled={rows.length>=300} onClick={()=>apply([...rows,{start:String(start),end:String(Math.min(3600,start+3)),text:""}])}>Add caption</s-button></div>{rows.length===0&&<s-paragraph>Add a caption or paste WebVTT below.</s-paragraph>}{rows.map((row,i)=><div key={i} className="rt-caption-row"><div className="rt-numeric-fields"><label>Start (seconds)<input type="text" inputMode="decimal" value={row.start} onChange={e=>update(i,{start:e.currentTarget.value})}/></label><label>End (seconds)<input type="text" inputMode="decimal" value={row.end} onChange={e=>update(i,{end:e.currentTarget.value})}/></label></div><label>Caption {i+1}<textarea rows={3} maxLength={500} value={row.text} onChange={e=>update(i,{text:e.currentTarget.value})}/></label><s-button onClick={()=>apply(rows.filter((_,j)=>j!==i))}>Remove caption</s-button></div>)}</>:<s-paragraph>Repair the WebVTT source to return to visual editing.</s-paragraph>}
 {error&&<s-banner tone="warning">{error} Finish editing before saving.</s-banner>}
 <details className="rt-disclosure" open={rows===null||undefined}><summary>Advanced caption editor (WebVTT)</summary><s-text-area label="WebVTT" value={value} onInput={e=>{const source=e.currentTarget.value;setState(draft(source));onChange(source);}}/></details></s-stack>;
}
