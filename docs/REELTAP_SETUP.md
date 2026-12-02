# ReelTap setup and release gates

## Architecture

Shopify app-owned metaobjects store video metadata, publishing state, products, playlists, timestamps and captions. Shopify Files/CDN stores and delivers native videos. Public social URLs play through official provider embeds. No media proxy, scraping, PostgreSQL, Redis or external video storage.

The included Prisma SQLite database stores installation sessions, temporary upload tickets, sync scheduling, encrypted TikTok authorization, pixel credentials and minimal analytics/attribution records. Use a persistent encrypted volume covering the Prisma database, one application instance, regular consistent SQLite backups and restricted file permissions. DATABASE_URL defaults to file:dev.sqlite locally; the Docker image defaults to file:/data/reeltap.sqlite. Mount a persistent volume at /data (owned by the node user). The container includes the build dependencies required by Vite, runs migrations before startup, and exposes /healthz. No npm lockfile exists yet; generate and commit one after a successful online install. Do not deploy on an ephemeral filesystem. Moving to a distributed database is a future scaling decision, not a launch dependency.

## Shopify development and deployment

1. Use Node 22.12+ and install Shopify CLI. Run npm install, npm run setup, npm test, npm run typecheck, npm run lint and npm run build.
2. Link the app with Shopify CLI (npm run config:link). The committed client_id is deliberately empty. Configure HTTPS app URL and authorized redirect URLs in Shopify's app settings. Copy .env.example to your private environment and populate secrets via the hosting provider, never Git.
3. Request scopes from shopify.app.toml: products, Files, web pixels, customer events and orders. App-owned metaobjects no longer require additional scopes with Admin API 2026-04 or newer. Confirm current API permissions and any protected customer data approval before enabling attribution.
4. Use npm run dev with a development store; deploy the app configuration and extensions using npm run deploy after linking. Deploy the separately hosted React Router runtime, running Prisma migrations before starting the process. Verify that app-owned definitions resolve in Liquid, and both the theme and pixel extensions install.
5. Upload a licensed video directly through ReelTap or select a Shopify File. Tag products, add captions/hotspots if desired, and publish. Add a Watch & Shop theme app block in the theme editor; select layout, playlist handle and display options. For a dedicated Watch & Shop page, create a Shopify page/template and place the feed block there. Link it in navigation if wanted.
6. Under Analytics, enable the pixel after the extension is deployed; verify the Shopify privacy/consent configuration and signed order webhooks before using reporting.

## Instagram

Manual public Reel URL imports require no Instagram login. For eligible professional-account username discovery, configure META_IG_ID, META_ACCESS_TOKEN and META_GRAPH_VERSION using a supported Graph API version and an appropriately authorized Meta professional account/app. Confirm Business Discovery permission and provider policy for this exact use case. ReelTap does not ask each merchant to authorize Instagram. Sync creates drafts, de-duplicates existing imports and preserves merchant edits. Automatic imports do not publish themselves. Rotate/renew the centralized Meta token through the approved Meta workflow.

## TikTok

Manual full public video URL imports require no TikTok authorization. Optional official Login Kit + Display API integration requires an approved app with user.info.basic and video.list scopes and the exact HTTPS callback SHOPIFY_APP_URL + /oauth/tiktok/callback. Configure TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET and a stable REELTAP_TOKEN_KEY of 64 hexadecimal characters (32 random bytes). Each merchant may connect one authorized TikTok account and confirm the connection in Shopify admin. Tokens are encrypted with shop-bound AES-256-GCM; refresh uses a lock and updates rotated tokens. Disconnect removes local credentials and attempts provider revocation. Preserve the encryption key alongside encrypted database backups; losing it requires reconnecting. Username-only TikTok discovery is not implemented because a supported authorized endpoint for arbitrary commercial username discovery has not been established. The optional account integration fetches at most 60 recent entries per run.

## Scheduler

Set REELTAP_SYNC_SECRET to at least 32 random characters. Configure an external managed cron to run node scripts/sync.mjs every 15 minutes with SHOPIFY_APP_URL and REELTAP_SYNC_SECRET in its secret environment. The authenticated endpoint processes up to three installed shops per page, five Instagram sources per shop per batch, and uses persisted cursors, leases and due times. The normal completed cycle is six hours, with failed runs retried after one hour; paginated source discovery continues on a later scheduler invocation. TikTok and smart playlists refresh on completion of the Instagram source cycle, and expired records are pruned. Monitor scheduler failures, rate limits and incomplete batches. No scheduler or production server is provisioned by this repository.

## Analytics and data

The web pixel records engagement only after the merchant enables tracking and Shopify permits analytics. Direct cart-line tagging additionally requires marketing permission, conservatively treating attribution as a marketing purpose. App-data metafields mirror tracking configuration to the widget; disabling tracking removes the ingestion key first, even if a cached widget or remote pixel takes time to update. Instagram playback events are limited by its embed; native and supported TikTok playback events supply more detail. Attribution uses private ReelTap line-item properties and authenticated paid/cancelled order webhooks, not indirect or view-through attribution. Retained merchandise amounts are grouped by currency, adjusted for reported line discounts and current quantities, and reconciled through order update snapshots. Cancelled and fully refunded orders are excluded. Refunds without quantity changes, tax adjustments, missing webhooks and assisted sales are not fully reconciled. This is an estimate, not net revenue. Test live privacy behavior and document the distinct order-attribution processing basis. Tracking IDs and order IDs are hashed; analytics events and attribution records are pruned after 90 days via the scheduler. New attribution is limited to orders created within the retention window, so old order updates do not repopulate pruned data. Coordinate retention and hash-secret rotation with the privacy request workflow. Customer/order redaction and shop deletion handlers exist. Settings → Privacy requests has an inbox and scoped JSON report for Shopify data requests; the app operator must arrange secure delivery to the store owner within 30 days and mark delivered only after actual delivery. Redaction retains only a time-limited hashed tombstone to prevent stale orders restoring deleted attribution. Privacy policy, lawful retention, staff access and response procedures still require owner review. Do not claim privacy compliance based on these handlers alone.

## Shopify App Pricing

Pricing is disabled by default. Configure actual pricing plans in the Shopify Partner/Dev Dashboard before setting REELTAP_PRICING_ENABLED=true. Supply REELTAP_APP_HANDLE for the Shopify-hosted plan page; supply SHOPIFY_PARTNER_ORG_ID, SHOPIFY_APP_GID and SHOPIFY_PARTNER_API_ACCESS_TOKEN for active subscription lookup. Plan prices, limits and trials have not been selected. After configuring and testing at least one hosted plan and the Partner API, explicitly set REELTAP_ENFORCE_SUBSCRIPTION=true to require a confirmed active subscription for new imports/uploads, publishing, playlist changes, social sync and activation of analytics. The check uses activeSubscription, caches only active results for five minutes, and distinguishes unavailable from no subscription. Existing storefront content, data access, unpublishing, deletion, disconnect and privacy requests remain available. No prices or usage charges are hardcoded; plan-specific quotas and storefront removal on cancellation are not enabled. Validate Partner API version/schema, hosted pricing, subscription changes and cancellation before public release.

## Current bounds and limitations

- Default Liquid discovery scans up to 50 entries and displays up to 25. Curated and smart playlist references let merchants target other items. Smart refresh scans up to 1,000 videos and 200 playlists per shop; validate throughput and extend pagination before larger catalogs.
- Shopify Files selection is bounded; staged uploads accept MP4/MOV/WebM up to 250 MB, subject to Shopify's own limits. Bytes upload from the browser directly to Shopify. Processing can be asynchronous.
- Native captions and interactive product hotspots work with Shopify-hosted video; third-party embeds retain provider controls, consent requirements, music rights, regional and availability constraints. Imported URL syntax does not guarantee playback.
- Cart addition uses Shopify Ajax Cart with locale-aware paths; cart count refresh and reeltap:cart-updated integration hooks are included. Theme-specific cart drawers and checkout behavior require cross-theme testing.
- Storefront styles are scoped; native playback respects reduced motion. WCAG 2.2 AA and performance targets remain acceptance criteria, not certified results.

## Production preflight

Run npm run preflight with the production environment injected before deploying. It reports missing/invalid configuration without printing secret values. A passing preflight is not a provider approval or a live-store test.

## Verification

See [RELEASE_QA.md](RELEASE_QA.md). Do not merge or publish until dependency-backed checks, Shopify configuration and real-store acceptance pass.

## Product experience update

See [roadmap status](PRODUCT_ROADMAP_STATUS.md) for new workflows and limits. Deploy the new app-owned metaobject definitions and run Prisma migrations before using widget presets, social metadata, campaigns or UGC. Campaign times are UTC, scheduled by the existing cron; no exact-time guarantee. UGC submissions are public URL references (not uploaded videos) and are never published automatically. Verify provider cover use and privacy before live release. The CTA experiment is off by default and only assigns sessions with applicable consent. Product attribution is available for new/reconciled order snapshots; legacy rows can lack product IDs.
