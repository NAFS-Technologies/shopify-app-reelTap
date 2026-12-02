import {register} from "@shopify/web-pixels-extension";
register(({analytics,settings})=>{
  const send=(event)=>fetch(settings.endpoint,{method:"POST",body:JSON.stringify({shop:settings.shop,key:settings.key,event}),headers:{"Content-Type":"text/plain"},credentials:"omit",keepalive:true}).catch(()=>{});
  analytics.subscribe("reeltap:interaction",event=>{
    const d=event.customData;
    if(!d)return;
    send({id:["experiment_exposure","experiment_cart"].includes(d.kind)?d.experimentId:event.id,kind:d.kind,video:d.video,widget:d.widget,amount:d.amount});
  });
  analytics.subscribe("checkout_started",event=>{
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
});
