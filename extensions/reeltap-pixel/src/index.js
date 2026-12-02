import {register} from "@shopify/web-pixels-extension";
import {assistKey,matchedAssist} from "./assisted.js";
register(({analytics,settings,browser,init,customerPrivacy})=>{
  let consent=init.customerPrivacy;
  const allowed=()=>consent?.analyticsProcessingAllowed===true&&consent?.marketingAllowed===true;
  customerPrivacy.subscribe("visitorConsentCollected",event=>{consent=event.customerPrivacy;if(!allowed())browser.sessionStorage.removeItem(assistKey).catch(()=>{});});
  const send=(event)=>fetch(settings.endpoint,{method:"POST",body:JSON.stringify({shop:settings.shop,key:settings.key,event}),headers:{"Content-Type":"text/plain"},credentials:"omit",keepalive:true}).catch(()=>{});
  analytics.subscribe("reeltap:interaction",event=>{
    const d=event.customData;
    if(!d||consent?.analyticsProcessingAllowed!==true)return;
    if(["experiment_exposure","experiment_cart","assisted_checkout"].includes(d.kind)&&!allowed())return;
    send({id:["experiment_exposure","experiment_cart"].includes(d.kind)?d.experimentId:event.id,kind:d.kind,video:d.video,widget:d.widget,amount:d.amount});
  });
  analytics.subscribe("checkout_started",event=>{
    if(!allowed())return;
    const lines=event.data.checkout.lineItems||[],seen=new Set();
    for(const line of lines){
      const video=line.properties?.find(p=>p.key==="_reeltap_video")?.value;
      const widget=line.properties?.find(p=>p.key==="_reeltap_widget")?.value;
      if(!video||!widget)continue;
      const key=video+"|"+widget;
      if(seen.has(key))continue;seen.add(key);
      send({id:event.id,kind:"checkout_started",video,widget,amount:1});
    }
  });
  analytics.subscribe("checkout_completed",async event=>{
    try{
      if(!allowed()){await browser.sessionStorage.removeItem(assistKey);return;}
      const raw=await browser.sessionStorage.getItem(assistKey);
      await browser.sessionStorage.removeItem(assistKey);
      const match=matchedAssist(raw,event.data?.checkout?.lineItems,Date.now());
      if(match&&allowed())await send({id:event.id,kind:"assisted_checkout",...match,amount:1});
    }catch{/* Cross-origin storage or unavailable checkout data is not a conversion. */}
  });
});
