# Public release and Shopify App Store checklist

Status: implementation preparation, not approval. Never submit or turn on public billing solely because code has merged.

- [ ] Link ReelTap in Shopify Dev Dashboard; confirm unique brand name, domain and matching name in TOML and listing.
- [ ] Generate and commit the npm lockfile; run full CI, Shopify CLI validation and clean deployment with persistent SQLite and scheduled maintenance.
- [ ] Review protected customer data access and all scopes; verify install, reauthorization, privacy webhooks, uninstall and billing cancellation.
- [ ] Test two independent development stores and themes; test mobile Safari/Android, keyboard, captions, reduced motion and all cart paths.
- [ ] Record before/after Lighthouse results and actual admin Web Vitals. Shopify requires storefront Lighthouse impact no greater than ten points; verify current requirements.
- [ ] Obtain approved provider credentials and rights for any social discovery and AI advertised. Do not advertise unsupported sync or use unlicensed media.
- [ ] Approve actual pricing, usage limits, support contact, privacy policy and terms. Publish legal policies and configure public URLs. Run npm run preflight:public.
- [ ] Upload the original 1200x1200 PNG icon in this folder. Capture unique actual app screenshots in a live test installation: library, editor, playlists, widget setup, storefront mobile, analytics and creator review. Do not submit synthetic screenshots or fabricated metrics.
- [ ] Prepare a demo shop with synthetic products, licensed native videos and test payments. No real customer data. Provide reviewer instructions and test credentials securely through the dashboard.
- [ ] Submit via Shopify Dev Dashboard only after reviewing the current requirements and listing draft.
- [ ] Built for Shopify: assess requirements after launch; qualifying paid-shop installs, reviews, rating, measured Web Vitals, speed and integration criteria are external eligibility gates. No badge is claimed.

Official references:
- https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements
- https://shopify.dev/docs/apps/launch/shopify-app-store/best-practices
- https://shopify.dev/docs/apps/launch/built-for-shopify/requirements
- https://shopify.dev/docs/apps/launch/app-store-review/review-process
