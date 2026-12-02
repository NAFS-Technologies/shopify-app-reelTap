import {refundLineAmounts,adjustMerchandise,refundLineKey} from "./refunds.mjs";
import {retainedAmount} from "./order-snapshot.mjs";
export const kinds = ["impression","open","play","complete","watch","product_click","add_to_cart","checkout_started","experiment_exposure","experiment_cart","assisted_checkout"];
export const validHandle = value => typeof value==="string" && /^(instagram|tiktok|shopify)-[0-9a-f]{32}$/.test(value);
export const validWidget = value => typeof value==="string" && /^[a-zA-Z0-9_-]{1,120}$/.test(value);
export function normalizeEvent(data){
  if(!data||!kinds.includes(data.kind)||!validHandle(data.video)||!validWidget(data.widget)||typeof data.id!=="string"||! /^[a-zA-Z0-9_:-]{1,150}$/.test(data.id))return null;
  const amount=data.kind==="watch"?Math.round(Number(data.amount)):data.kind==="add_to_cart"?Math.round(Number(data.amount)):1;
  if(!Number.isSafeInteger(amount)||amount<1||amount>(data.kind==="watch"?300:data.kind==="add_to_cart"?10:1))return null;
  return {id:data.id,kind:data.kind,video:data.video,widget:data.widget,amount};
}
function micros(value){
  if(typeof value!=="string"&&typeof value!=="number")return null;
  const text=String(value);
  if(!/^\d{1,12}(\.\d{1,6})?$/.test(text))return null;
  const [whole,frac=""]=text.split(".");
  return BigInt(whole)*1000000n+BigInt(frac.padEnd(6,"0"));
}
export function hasTaggedLine(order){
  return Boolean(Array.isArray(order?.line_items)&&order.line_items.some(line=>Array.isArray(line?.properties)&&validHandle(line.properties.find(p=>p?.name==="_reeltap_video")?.value)&&validWidget(line.properties.find(p=>p?.name==="_reeltap_widget")?.value)));
}
export function taggedLines(order){
  if(!order||!Array.isArray(order.line_items)||! /^[A-Z]{3}$/.test(order.currency||""))return [];
  const groups=new Map(),refunds=refundLineAmounts(order);
  for(const line of order.line_items){
    if(!Array.isArray(line?.properties))continue;
    const video=line.properties.find(p=>p?.name==="_reeltap_video")?.value;
    const widget=line.properties.find(p=>p?.name==="_reeltap_widget")?.value;
    if(!validHandle(video)||!validWidget(widget))continue;
    const currency=line.price_set?.shop_money?.currency_code||order.currency;
    if(!/^[A-Z]{3}$/.test(currency))continue;
    const price=micros(line.price_set?.shop_money?.amount??line.price);
    const original=line.quantity,quantity=line.current_quantity??original;
    if(price===null||!Number.isSafeInteger(original)||original<1||original>10000||!Number.isSafeInteger(quantity)||quantity<1||quantity>original)continue;
    let discount=0n;
    if(Array.isArray(line.discount_allocations)&&line.discount_allocations.length){
      let valid=true;
      for(const d of line.discount_allocations){const a=micros(d.amount_set?.shop_money?.amount??d.amount);if(a===null){valid=false;break;}discount+=a;}
      if(!valid)continue;
    }else{const d=micros(line.total_discount??"0");if(d===null)continue;discount=d;}
    const retained=retainedAmount(price,discount,original,quantity),full=retainedAmount(price,discount,original,original);
    if(retained===null||full===null)continue;
    const net=adjustMerchandise(retained,full,refunds.get(refundLineKey(line.id))||0n);
    if(net>9000000000000000n)continue;
    const rawProduct=String(line.product_id||"");const productId=/^\d{1,20}$/.test(rawProduct)?"gid://shopify/Product/"+rawProduct:null;
    const key=[video,widget,currency,productId||""].join("|");
    const old=groups.get(key)||{video,widget,currency,amountMicros:0n,quantity:0,...(productId?{productId}:{})};
    old.amountMicros+=net;old.quantity+=quantity;groups.set(key,old);
  }
  return [...groups.values()];
}
