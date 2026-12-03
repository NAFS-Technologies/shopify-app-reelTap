import WorkspaceNav from "../reeltap/WorkspaceNav";
import type {ActionFunctionArgs,LoaderFunctionArgs} from "react-router";
import {useFetcher,useLoaderData} from "react-router";
import db from "../db.server";
import {authenticate} from "../shopify.server";
import {listVideos,videoView} from "../reeltap/shopify-content.server";
import {listWidgets} from "../reeltap/widget.server";
import {guideLocale,setupState} from "../reeltap/onboarding.mjs";
export async function loader({request}:LoaderFunctionArgs){
 const {admin,session}=await authenticate.admin(request);
 const [page,presets,saved]=await Promise.all([listVideos(admin,null,100),listWidgets(admin),db.reelOnboarding.findUnique({where:{shop:session.shop}})]);
 const placement=saved?.placementConfirmed||false,shopping=saved?.shoppingConfirmed||false;
 return {locale:guideLocale(saved?.locale),placement,shopping,states:setupState(page.nodes.map(videoView),page.pageInfo.hasNextPage,presets.items.length,placement,shopping)};
}
export async function action({request}:ActionFunctionArgs){
 const {session}=await authenticate.admin(request),f=await request.formData(),current=await db.reelOnboarding.findUnique({where:{shop:session.shop}});
 const intent=f.get("intent");
 const locale=intent==="locale"?guideLocale(f.get("locale")):guideLocale(current?.locale);
 let placement=current?.placementConfirmed||false,shopping=current?.shoppingConfirmed||false;
 if(intent==="placement"){placement=f.get("checked")==="true";if(!placement)shopping=false;}
 else if(intent==="shopping")shopping=placement&&f.get("checked")==="true";
 else if(intent!=="locale")return {ok:false};
 const values={locale,placementConfirmed:placement,shoppingConfirmed:shopping};
 await db.reelOnboarding.upsert({where:{shop:session.shop},create:{shop:session.shop,...values},update:values});return {ok:true};
}
const copy:Record<string,{heading:string;intro:string;steps:string[];descriptions:string[];placement:string;shopping:string;optional:string;help:string;language:string;states:Record<string,string>;open:string}>={
 en:{heading:"Get started",intro:"Prepare your first shoppable video. Status is checked against the first 100 library entries; storefront checks are your own confirmations.",steps:["Import a video","Tag products and publish","Create a widget preset","Place and preview the widget","Test the shopping journey"],descriptions:["Upload to Shopify or use a supported social embed.","Choose products, cover and captions; publish after reviewing.","Choose a layout and playback settings.","Open the theme editor, add a ReelTap block and preview mobile and desktop.","Check playback, keyboard focus, variants, cart updates and checkout on a test store."],placement:"I placed and previewed the widget.",shopping:"I tested the video and shopping journey on my test store.",optional:"Optional: configure social connections, analytics consent and a paid plan if available.",help:"Merchant help",language:"Guide language",states:{done:"Detected",pending:"To do",verify:"Check library",confirmed:"Confirmed by you"},open:"Open"},
 bn:{heading:"শুরু করুন",intro:"প্রথম শপেবল ভিডিও তৈরি করুন। প্রথম ১০০টি ভিডিও পরীক্ষা করা হয়; স্টোরফ্রন্ট পরীক্ষা নিজে নিশ্চিত করুন।",steps:["ভিডিও যোগ করুন","পণ্য ট্যাগ করে প্রকাশ করুন","উইজেট প্রিসেট তৈরি করুন","উইজেট যোগ ও প্রিভিউ করুন","কেনাকাটার ধাপ পরীক্ষা করুন"],descriptions:["Shopify-তে আপলোড করুন অথবা সমর্থিত সোশ্যাল এমবেড ব্যবহার করুন।","পণ্য, কভার ও ক্যাপশন নির্বাচন করে প্রকাশ করুন।","লেআউট ও প্লেব্যাক সেটিং নির্বাচন করুন।","থিম এডিটরে ReelTap ব্লক যোগ করে মোবাইল ও ডেস্কটপ দেখুন।","টেস্ট স্টোরে প্লেব্যাক, কিবোর্ড, ভ্যারিয়েন্ট, কার্ট ও চেকআউট পরীক্ষা করুন।"],placement:"আমি উইজেট যোগ করে প্রিভিউ করেছি।",shopping:"আমি টেস্ট স্টোরে কেনাকাটার ধাপ পরীক্ষা করেছি।",optional:"ঐচ্ছিক: সোশ্যাল সংযোগ, অ্যানালিটিক্স সম্মতি ও উপলব্ধ প্ল্যান সেট করুন।",help:"সহায়তা",language:"গাইডের ভাষা",states:{done:"পাওয়া গেছে",pending:"বাকি",verify:"লাইব্রেরি দেখুন",confirmed:"আপনি নিশ্চিত করেছেন"},open:"খুলুন"},
 ar:{heading:"ابدأ الاستخدام",intro:"جهّز أول فيديو قابل للتسوق. يتم فحص أول 100 فيديو، وتؤكد أنت اختبارات واجهة المتجر.",steps:["استيراد فيديو","ربط المنتجات والنشر","إنشاء إعداد للعنصر","إضافة العنصر ومعاينته","اختبار رحلة الشراء"],descriptions:["ارفع الفيديو إلى Shopify أو استخدم تضميناً اجتماعياً مدعوماً.","حدد المنتجات والغلاف والتسميات التوضيحية ثم انشر بعد المراجعة.","اختر التخطيط وإعدادات التشغيل.","أضف عنصر ReelTap في محرر القالب وعاينه على الهاتف والكمبيوتر.","اختبر التشغيل ولوحة المفاتيح والمتغيرات والسلة والدفع في متجر اختبار."],placement:"أضفت العنصر وعاينته.",shopping:"اختبرت الفيديو ورحلة الشراء في متجر الاختبار.",optional:"اختياري: إعداد الاتصالات الاجتماعية وموافقة التحليلات والخطة المدفوعة إن توفرت.",help:"مساعدة التاجر",language:"لغة الدليل",states:{done:"تم العثور عليه",pending:"مطلوب",verify:"تحقق من المكتبة",confirmed:"أكدته بنفسك"},open:"فتح"}
};
const urls=["/app/import","/app/videos","/app/additional","/app/additional","/app/help"];
export default function Onboarding(){
 const d=useLoaderData<typeof loader>(),f=useFetcher<typeof action>(),c=copy[d.locale]||copy.en,busy=f.state!=="idle";
 const finished=(i:number)=>d.states[i]==="done"||d.states[i]==="confirmed";
 const groups=[[0],[1],[2,3,4]],done=groups.filter(g=>g.every(finished)).length;
 return <s-page heading={c.heading}><WorkspaceNav area="settings"/><div dir={d.locale==="ar"?"rtl":"ltr"}><s-section><div className="rt-section-head"><h3>{done}/3</h3><s-select label={c.language} value={d.locale} onChange={e=>f.submit({intent:"locale",locale:e.currentTarget.value},{method:"POST"})}><s-option value="en">English</s-option><s-option value="bn">বাংলা</s-option><s-option value="ar">العربية</s-option></s-select></div><progress className="rt-setup-progress" value={done} max="3" aria-label={c.heading}/><s-paragraph>{c.intro}</s-paragraph></s-section>
 {groups.map((group,index)=><s-section key={index} heading={(index+1)+". "+c.steps[group[0]]}><s-badge tone={group.every(finished)?"success":"info"}>{c.states[group.every(finished)?(index===2?"confirmed":"done"):"pending"]}</s-badge>{group.map(i=><div key={i} className="rt-guide-row"><div><strong>{c.steps[i]}</strong><p>{c.descriptions[i]}</p></div><s-button href={urls[i]}>{c.open}</s-button>{i===3&&<s-checkbox label={c.placement} checked={d.placement} disabled={busy} onChange={e=>f.submit({intent:"placement",checked:String(e.currentTarget.checked)},{method:"POST"})}/>}{i===4&&<s-checkbox label={c.shopping} checked={d.shopping} disabled={busy||!d.placement} onChange={e=>f.submit({intent:"shopping",checked:String(e.currentTarget.checked)},{method:"POST"})}/>}</div>)}</s-section>)}
 <s-section><details className="rt-disclosure"><summary>{c.optional}</summary><s-stack direction="inline" gap="base"><s-link href="/app/integrations">Integrations</s-link><s-link href="/app/analytics">Analytics</s-link><s-link href="/app/settings">Settings</s-link><s-link href="/app/help">{c.help}</s-link></s-stack></details></s-section></div></s-page>;
}
