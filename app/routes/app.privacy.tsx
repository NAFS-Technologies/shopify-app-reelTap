import WorkspaceNav from "../reeltap/WorkspaceNav";
import {useState} from "react";
import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {useFetcher,useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
import {privacyRequests,privacyReport,markDataRequestDelivered} from "../reeltap/privacy.server";
export async function loader({request}:LoaderFunctionArgs){
  const {session}=await authenticate.admin(request);
  const now=Date.now();
  return {requests:(await privacyRequests(session.shop)).map(item=>({...item,overdue:!item.resolvedAt&&item.createdAt.getTime()+30*86400000<now}))};
}
export async function action({request}:ActionFunctionArgs){
  const {session}=await authenticate.admin(request);
  const form=await request.formData(),id=String(form.get("id")||"");
  if(!/^[a-f0-9]{64}$/.test(id))return {error:true,message:"Invalid request."};
  if(form.get("intent")==="report"){
    try{return {error:false,report:await privacyReport(session.shop,id)};}catch{return {error:true,message:"Report unavailable."};}
  }
  if(form.get("intent")==="delivered"){
    await markDataRequestDelivered(session.shop,id);
    return {error:false,message:"Marked delivered. Requested order references removed from the request inbox."};
  }
  return {error:true,message:"Invalid action."};
}
export default function Privacy(){
  const {requests}=useLoaderData<typeof loader>(),f=useFetcher<typeof action>();
  const [confirm,setConfirm]=useState<string|null>(null);
  const data=f.data;
  const report=data&&"report" in data?data.report:null;
  function download(){
    if(!report)return;
    const blob=new Blob([JSON.stringify(report,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=url;a.download="reeltap-data-request-"+report.requestReference+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <s-page heading="Privacy requests"><WorkspaceNav area="settings"/>
    <s-link slot="breadcrumb-actions" href="/app/settings">Settings</s-link>
    <s-section heading="Customer data requests">
      <s-paragraph>Shopify data requests appear here. Review the report and arrange secure delivery to the store owner within 30 days of receipt. Mark delivered only after the response is actually sent. ReelTap does not automatically email reports.</s-paragraph>
      {!requests.length&&<s-paragraph>No data requests received.</s-paragraph>}
      {requests.map(item=><s-box key={item.id} padding="base" borderWidth="base" borderRadius="base">
        <s-stack direction="block" gap="base">
          <s-heading>Request {item.requestRef}</s-heading>
          <s-text>Received {new Date(item.createdAt).toLocaleDateString()} · Due {new Date(new Date(item.createdAt).getTime()+30*86400000).toLocaleDateString()}</s-text>
          <s-badge tone={item.resolvedAt?"success":item.overdue?"critical":"warning"}>{item.resolvedAt?"Delivered":"Pending"}</s-badge>
          {!item.resolvedAt&&<s-stack direction="inline" gap="base"><s-button disabled={f.state!=="idle"} onClick={()=>f.submit({intent:"report",id:item.id},{method:"POST"})}>Prepare report</s-button><s-button onClick={()=>setConfirm(item.id)}>Mark delivered</s-button></s-stack>}
          {confirm===item.id&&!item.resolvedAt&&<s-banner tone="warning">Confirm you have securely provided the response to the store owner. <s-button onClick={()=>{f.submit({intent:"delivered",id:item.id},{method:"POST"});setConfirm(null);}}>Confirm delivery</s-button><s-button onClick={()=>setConfirm(null)}>Cancel</s-button></s-banner>}
        </s-stack>
      </s-box>)}
      {data&&"message" in data&&<s-banner tone={data.error?"critical":"success"}>{data.message}</s-banner>}
      {report&&<s-box padding="base" borderWidth="base"><s-heading>Report prepared: {report.requestReference}</s-heading><s-text>{report.records.length} matching records</s-text><s-button onClick={download}>Download JSON report</s-button></s-box>}
    </s-section>
  </s-page>;
}
