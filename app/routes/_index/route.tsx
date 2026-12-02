import type {LoaderFunctionArgs,MetaFunction} from "react-router";
import {redirect,Form,useLoaderData} from "react-router";
import {login} from "../../shopify.server";
import {validShopDomain} from "../../reeltap/rate.mjs";
import styles from "./styles.module.css";
export const meta:MetaFunction=()=>[{title:"ReelTap — Watch. Tap. Shop."},{name:"description",content:"Turn native videos and supported social content into shoppable storefront experiences for Shopify."}];
function safeUrl(value:string|undefined){try{const u=new URL(value||"");return u.protocol==="https:"&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export const loader=async({request}:LoaderFunctionArgs)=>{
 const url=new URL(request.url),shop=url.searchParams.get("shop");
 if(shop&&validShopDomain(shop))throw redirect("/app?"+url.searchParams.toString());
 const email=(process.env.REELTAP_SUPPORT_EMAIL||"").trim();
 return {showForm:Boolean(login),email:/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)?email:null,privacy:safeUrl(process.env.REELTAP_PRIVACY_URL),terms:safeUrl(process.env.REELTAP_TERMS_URL),listing:safeUrl(process.env.REELTAP_LISTING_URL)};
};
const features=[
 ["01","Build your video library","Upload directly to Shopify Files or organize supported public social links."],
 ["02","Make video shoppable","Tag products, create timed hotspots and choose storefront layouts."],
 ["03","Understand performance","Review consent-aware engagement, attributed merchandise and weekly performance."],
 ["04","Manage creator content","Review submissions, schedule campaigns and organize creator records."]
];
export default function App(){
 const d=useLoaderData<typeof loader>();
 return <main className={styles.page}><a className={styles.skip} href="#main-content">Skip to content</a>
 <header className={styles.header}><a href="/" className={styles.brand}><img src="/reeltap-mark.svg" width="36" height="36" alt=""/>ReelTap</a><nav aria-label="Main navigation"><a href="#features">Features</a><a href="#support">Support</a><a className={styles.smallButton} href="#connect">Connect store</a></nav></header>
 <section className={styles.hero} id="main-content"><div className={styles.heroCopy}><p className={styles.eyebrow}>VIDEO COMMERCE FOR SHOPIFY</p><h1>Watch.<br/>Tap.<br/><em>Shop.</em></h1><p>Make the videos your customers love part of their shopping journey. From the first view to a tagged product, keep the experience connected.</p><a className={styles.primary} href="#connect">Connect your store</a></div>
 <div className={styles.art} aria-hidden="true"><div className={styles.artLabel}>SHOPS IN MOTION</div><div className={styles.cardOne}><span className={styles.play}>▶</span><div>Watch the detail</div></div><div className={styles.cardTwo}><span className={styles.play}>▶</span><div>Discover the look</div></div><div className={styles.tag}>01 / VIDEO COMMERCE</div></div></section>
 <section className={styles.features} id="features"><p className={styles.eyebrow}>THE WORKFLOW</p><h2>From content to commerce.</h2><div className={styles.grid}>{features.map(([n,title,body])=><article key={n}><span>{n}</span><h3>{title}</h3><p>{body}</p></article>)}</div></section>
 <section className={styles.connect} id="connect"><div><p className={styles.eyebrow}>GET STARTED</p><h2>Your store.<br/>Your content.</h2><p>For authorized merchants. Store connection requires a configured Shopify application.</p></div><div>{d.listing?<a className={styles.primary} href={d.listing}>View app listing</a>:<p>Public App Store listing is not yet linked.</p>}{d.showForm&&<Form className={styles.form} method="post" action="/auth/login"><label htmlFor="shop">Shop domain</label><input id="shop" type="text" name="shop" placeholder="your-store.myshopify.com" required autoComplete="url" spellCheck={false} pattern="[a-zA-Z0-9][a-zA-Z0-9-]*[.]myshopify[.]com"/><button type="submit" className={styles.primary}>Continue with Shopify</button></Form>}</div></section>
 <footer id="support" className={styles.footer}><div><strong>ReelTap</strong><p>Watch. Tap. Shop.</p></div><div><strong>Support</strong>{d.email?<p><a href={"mailto:"+d.email}>{d.email}</a></p>:<p>Merchant support is available through your established app operator.</p>}{d.privacy&&<a href={d.privacy}>Privacy policy</a>}{d.terms&&<a href={d.terms}>Terms of service</a>}</div></footer></main>;
}
