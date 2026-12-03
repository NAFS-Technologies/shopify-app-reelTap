import WorkspaceNav from "../reeltap/WorkspaceNav";
import {useState} from "react";
import type {LoaderFunctionArgs} from "react-router";
import {useLoaderData} from "react-router";
import {authenticate} from "../shopify.server";
export async function loader({request}:LoaderFunctionArgs){
 await authenticate.admin(request);
 const email=(process.env.REELTAP_SUPPORT_EMAIL||"").trim();
 return {email:/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)?email:null};
}
const articles=[
 ["First video","In Add videos, select Shopify file, direct upload or social link. Check that the creator has granted usage rights. Tag available products, choose a cover, add captions and publish."],
 ["Place a widget","In Widgets save a preset. Use the theme-editor link, add the ReelTap app block, select the preset and save the theme. Preview before publishing. Keep the existing theme media gallery unless you intentionally change it."],
 ["Test shopping","Use a development store. Check variant selection, quantities, sold-out items, cart drawer and checkout. Test touch, keyboard, screen reader and reduced motion. Confirm videos pause when hidden."],
 ["Social sources","Instagram requires a supported professional account and configured Meta permissions for discovery. TikTok connected discovery is optional. Social embeds depend on the provider; do not download content without rights."],
 ["Privacy and analytics","Enable analytics only with appropriate consent and policy disclosure. Review the privacy inbox and deliver responses securely. Attributed merchandise is not necessarily net revenue. Assisted signals are separate."],
 ["Creators and submissions","Review every submission before publishing. Approve or reject the content. Only request delayed file cleanup for uploads owned by the app that are not reused elsewhere. Commission records are estimates, not payments."],
 ["Troubleshooting","Check Content health and the action inbox for import/index issues. For cart incompatibility, choose the adapter appropriate to the theme. When requesting support include the affected feature, error message, browser and steps to reproduce. Never send API tokens or customer details."]
];
export default function Help(){
 const {email}=useLoaderData<typeof loader>(),[query,setQuery]=useState("");const visible=articles.filter(article=>article.join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 return <s-page heading="Merchant help center"><WorkspaceNav area="settings"/><s-section><label className="rt-search"><span className="rt-sr-only">Search help</span><input type="search" value={query} onChange={e=>setQuery(e.currentTarget.value)} placeholder="Search help articles"/></label><s-link href="/app/onboarding">Guided setup</s-link></s-section><s-section heading="Help articles">{visible.length?visible.map(([title,body])=><details key={title} className="rt-disclosure"><summary>{title}</summary><s-paragraph>{body}</s-paragraph></details>):<s-paragraph>No articles match this search.</s-paragraph>}</s-section><s-section heading="Contact support">{email?<s-link href={"mailto:"+email}>{email}</s-link>:<s-paragraph>Contact the app operator through your established support channel. A public support address must be configured before launch.</s-paragraph>}</s-section></s-page>;
}
