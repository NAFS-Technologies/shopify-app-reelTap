export const guideLocales=["en","bn","ar"];
export function guideLocale(value){return guideLocales.includes(value)?value:"en";}
export function setupState(videos,more,presets,placement,shopping){
 const checked=videos.some(v=>v.published&&v.products.length>0);
 return [videos.length?"done":"pending",checked?"done":more?"verify":"pending",presets>0?"done":"pending",placement?"confirmed":"pending",placement&&shopping?"confirmed":"pending"];
}
