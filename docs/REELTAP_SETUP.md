# ReelTap setup and release gates

## Architecture
Shopify app-owned metaobjects are the content system; Shopify Files/CDN and official social embeds deliver video. The existing Prisma/SQLite adapter stores Shopify installation sessions only. Use a persistent encrypted volume and a single application instance, not an ephemeral filesystem; a managed D1 session adapter is a future deployment option. No PostgreSQL, Redis, scraping, video proxy, or separate video storage.

## Development
1. Install Node 22.12+ and Shopify CLI. Run npm install, npm run setup, npm run dev. Link to a development app named ReelTap (the repository has an empty client_id). Configure the app URL and redirect URLs via Shopify CLI. Deploy config + extension with shopify app deploy after linking.
2. Approve read_products and read_files. Declarative app-owned metaobjects use Admin API 2026-10. Test their creation and Liquid alias resolution on a development store.
3. Upload an original video in Content → Files or import a public social URL. Tag products; publish. Add the Watch & Shop app block in the theme editor. Change layout, card counts, heading, playlist and radius. Test checkout cart contents; cart-drawer refresh is theme-specific (custom reeltap:cart-updated event).
4. For Instagram discovery set META_IG_ID, META_ACCESS_TOKEN, META_GRAPH_VERSION (an approved version such as v26.0, verify with Meta) as server secrets. Obtain appropriate Meta app permissions and permission for this use case; do not expose tokens. Manual discovery fetches the latest 25 posts, creates Reel drafts, preserves existing records and remembers the source. TikTok username sync is intentionally disabled until an authorized provider exists.
5. Set REELTAP_SYNC_SECRET to a random secret of at least 32 characters. A managed scheduler can POST /internal/reeltap-sync?shop=STORE.myshopify.com with Authorization: Bearer SECRET every six hours per installed store. No scheduler has been provisioned; the endpoint is limited to one shop and 50 sources per invocation. Configure rate limits, retries, token refresh and centralized scheduling before public launch.
6. Social playback uses explicit provider load; verify provider embeds, consent policy, availability, and iOS behavior. No raw media URLs are downloaded. Merchants must have content and music rights. Native video uses muted playback when allowed and respects reduced motion.

## Current limits and release gates
- First 50 published metaobjects available to the Liquid widget, max 25 displayed; library admin has cursor pagination. A curated playlist reference model is required for larger libraries and custom ordering.
- Latest 50 Shopify Files selector; upload through Shopify admin. Direct staged upload, file search, custom thumbnails, captions and timed hotspots remain outstanding.
- Social manual import validates URL structure, not whether the post currently exists; external fallback link provided. Instagram discovery is conditional on Meta authorization and not validated with a live account. TikTok automatic discovery and optional merchant OAuth are not implemented.
- Carousel, grid and stories layouts, modal player, product picker, variants and Ajax cart are included. Floating widget, banner, standalone feed, quick view, shop-the-look, theme cart-drawer integrations and advanced smart playlists remain outstanding.
- No analytics or revenue attribution, billing, consent-aware pixel, or App Store submission yet. Privacy webhook skeletons are included only for session deletion/data minimization, not a full compliance certification.
- Run npm run typecheck, npm run lint, npm run build, node --test tests/*.test.mjs, Shopify CLI theme validation. Test on real iOS Safari/Chrome, Android, desktop, keyboard and screen reader, Shopify Markets, multiple themes, deleted products, unavailable variants, provider failures, and tenant isolation. No WCAG conformance claim until audited.
