# ReelTap setup and release gates

## Architecture

Shopify app-owned metaobjects store video metadata, publishing state, products, playlists, timestamps and captions. Shopify Files/CDN stores and delivers native videos. Public social URLs play through official provider embeds. No media proxy, scraping, PostgreSQL, Redis or external video storage.

The included Prisma SQLite database stores installation sessions, temporary upload tickets, sync scheduling, encrypted TikTok authorization, pixel credentials and minimal analytics/attribution records. Use one application instance with a persistent encrypted volume, regular consistent SQLite backups and restricted file permissions. `DATABASE_URL` defaults to `file:dev.sqlite` locally and `file:/data/reeltap.sqlite` in Docker. Mount the volume at `/data` and give the node user ownership of its database directory. The Docker build uses the committed npm lockfile. The container runs migrations before startup and exposes `/healthz`.

## Shopify development and deployment

1. Use Node 22.12+ and install Shopify CLI. Run `npm ci`, `npm run setup`, `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`.
2. `shopify.app.toml` targets the dedicated ReelTap for Aura app on `aura-e9r1kzqk.myshopify.com`. Use a separate app configuration for another store or for development. Set `SHOPIFY_APP_DISTRIBUTION=single-merchant` for a custom-distribution runtime. Populate the remaining environment variables from `.env.example` in the hosting provider's private environment.
3. Request scopes from shopify.app.toml: products, Files, web pixels, customer events and orders. App-owned metaobjects no longer require additional scopes with Admin API 2026-04 or newer. Confirm current API permissions and any protected customer data approval before enabling attribution.
4. Use npm run dev with a development store; deploy the app configuration and extensions using npm run deploy after linking. Deploy the separately hosted React Router runtime, running Prisma migrations before starting the process. Verify that app-owned definitions resolve in Liquid, and both the theme and pixel extensions install.
5. Upload a licensed video directly through ReelTap or select a Shopify File. Tag products, add captions/hotspots if desired, and publish. Add a Watch & Shop theme app block in the theme editor; select layout, playlist handle and display options. For a dedicated Watch & Shop page, create a Shopify page/template and place the feed block there. Link it in navigation if wanted.
6. Under Analytics, enable the pixel after the extension is deployed; verify the Shopify privacy/consent configuration and signed order webhooks before using reporting.

## Aura release workflow

ReelTap CI runs the offline checks, application build and storefront browser tests on pull requests. A successful push or manual run on the current `main` revision can release the app configuration, theme extension and pixel to **ReelTap for Aura**. GitHub Actions reads `SHOPIFY_SERVICE_ACCOUNT_TOKEN` only in the release step. Rotate this secret in the repository before the app-scoped Shopify service account token expires. The release links back to its source commit in Shopify. To roll back a storefront release, open **Versions** for ReelTap for Aura and release the previous version.

The workflow checks the existing runtime's health. Runtime code changes must also be rolled out on the host described below.

## Shopify App Store release

`shopify.app.public.toml` targets the public ReelTap registration and uses `https://reeltap-app.stores.nafs.tech`. The public Compose project lives in `/srv/nafs-reeltap-public` on the NAFS Hostinger server. It listens on localhost port `3532` and stores SQLite in its own directory on the encrypted volume mounted by `nafs-reeltap-storage`. Credentials and the sync secret live in `/etc/nafs-reeltap-public/runtime.env`. Leave `SHOPIFY_APP_DISTRIBUTION` unset for this runtime.

The public services are `nafs-reeltap-public`, `nafs-reeltap-public-sync.timer`, and `nafs-reeltap-public-backup.timer`. Encrypted daily backups are retained for 14 days in `/var/backups/nafs-reeltap-public`. Use `systemctl restart nafs-reeltap-public` and check `/healthz` after rolling out a new image.

Build the production image with `--build-arg SHOPIFY_APP_URL=https://reeltap-app.stores.nafs.tech` so React Router recognizes the HTTPS app origin for form submissions forwarded by the host proxy.

Use `npm run preflight:public` with the public runtime environment and validate using `shopify app config validate --config shopify.app.public.toml`. Release a version using `shopify app deploy --config shopify.app.public.toml`. Shopify requires Level 1 protected customer data access for the order attribution webhooks in this configuration. Complete the [App Store checklist](launch/APP_STORE_CHECKLIST.md) before submitting the listing for Shopify review.

Set `REELTAP_REQUIRE_DATA_AGREEMENT=true`, `REELTAP_PRIVACY_URL=https://reeltap-app.stores.nafs.tech/privacy.html`, and `REELTAP_TERMS_URL=https://reeltap-app.stores.nafs.tech/merchant-data-processing-agreement.html` in the public runtime. Merchants accept the current revision in Analytics → Tracking before enabling analytics. When materially changing the agreement, update both the version in `app/reeltap/data-agreement.server.ts` and the published document. Provide the agreement link in the listing’s terms field where available.

## Aura by Athina hosting

The runtime is provisioned on the NAFS Hostinger server at `https://reeltap.stores.nafs.tech`. LiteSpeed proxies to the app on loopback port `3531`. The Compose project lives in `/srv/nafs-reeltap`. Keep runtime settings and encryption keys in `/etc/nafs-reeltap` with root-only permissions. The `nafs-reeltap` systemd service starts after `nafs-reeltap-storage` mounts the LUKS volume. Check `/healthz` after deployment.

The `nafs-reeltap-sync.timer` runs synchronization and retention every 15 minutes. The `nafs-reeltap-backup.timer` uses the SQLite backup API, checks the snapshot, encrypts it and keeps 14 days of backups under `/var/backups/nafs-reeltap`. Preserve the backup key separately from exported backups. Stop or restart the app with `systemctl stop nafs-reeltap` or `systemctl restart nafs-reeltap`.

## Instagram

Manual public Reel URL imports require no Instagram login. For eligible professional-account username discovery, configure META_IG_ID, META_ACCESS_TOKEN and META_GRAPH_VERSION using a supported Graph API version and an appropriately authorized Meta professional account/app. Confirm Business Discovery permission and provider policy for this exact use case. ReelTap does not ask each merchant to authorize Instagram. Sync creates drafts, de-duplicates existing imports and preserves merchant edits. Automatic imports do not publish themselves. Rotate/renew the centralized Meta token through the approved Meta workflow.

## TikTok

Manual full public video URL imports require no TikTok authorization. Optional official Login Kit + Display API integration requires an approved app with user.info.basic and video.list scopes and the exact HTTPS callback SHOPIFY_APP_URL + /oauth/tiktok/callback. Configure TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET and a stable REELTAP_TOKEN_KEY of 64 hexadecimal characters (32 random bytes). Each merchant may connect one authorized TikTok account and confirm the connection in Shopify admin. Tokens are encrypted with shop-bound AES-256-GCM; refresh uses a lock and updates rotated tokens. Disconnect removes local credentials and attempts provider revocation. Preserve the encryption key alongside encrypted database backups; losing it requires reconnecting. Username-only TikTok discovery is not implemented because a supported authorized endpoint for arbitrary commercial username discovery has not been established. The optional account integration fetches at most 60 recent entries per run.

## Scheduler

Set REELTAP_SYNC_SECRET to at least 32 random characters. Configure an external managed cron to run node scripts/sync.mjs every 15 minutes with SHOPIFY_APP_URL and REELTAP_SYNC_SECRET in its secret environment. The authenticated endpoint processes up to three installed shops per page, five Instagram sources per shop per batch, and uses persisted cursors, leases and due times. The normal completed cycle is six hours, with failed runs retried after one hour; paginated source discovery continues on a later scheduler invocation. TikTok and smart playlists refresh on completion of the Instagram source cycle, and expired records are pruned. Monitor scheduler failures, rate limits and incomplete batches. No scheduler or production server is provisioned by this repository.

## Analytics and data

The web pixel records engagement only after the merchant enables tracking and Shopify permits analytics. Direct cart-line tagging additionally requires marketing permission, conservatively treating attribution as a marketing purpose. App-data metafields mirror tracking configuration to the widget; disabling tracking removes the ingestion key first, even if a cached widget or remote pixel takes time to update. Instagram playback events are limited by its embed; native and supported TikTok playback events supply more detail. Attribution uses private ReelTap line-item properties and authenticated paid/cancelled order webhooks, not indirect or view-through attribution. Retained merchandise amounts are grouped by currency, adjusted for reported line discounts and current quantities, and reconciled through order update snapshots. Cancelled and fully refunded orders are excluded. Refunds without quantity changes, tax adjustments, missing webhooks and assisted sales are not fully reconciled. This is an estimate, not net revenue. Test live privacy behavior and document the distinct order-attribution processing basis. Tracking IDs and order IDs are hashed; analytics events and attribution records are pruned after 90 days via the scheduler. New attribution is limited to orders created within the retention window, so old order updates do not repopulate pruned data. Coordinate retention and hash-secret rotation with the privacy request workflow. Customer/order redaction and shop deletion handlers exist. Settings → Privacy requests has an inbox and scoped JSON report for Shopify data requests; the app operator must arrange secure delivery to the store owner within 30 days and mark delivered only after actual delivery. Redaction retains only a time-limited hashed tombstone to prevent stale orders restoring deleted attribution. Privacy policy, lawful retention, staff access and response procedures still require owner review. Do not claim privacy compliance based on these handlers alone.

## Shopify App Pricing

Pricing is disabled by default. Configure actual pricing plans in the Shopify Partner/Dev Dashboard before setting REELTAP_PRICING_ENABLED=true. Supply REELTAP_APP_HANDLE for the Shopify-hosted plan page; supply SHOPIFY_PARTNER_ORG_ID, SHOPIFY_APP_GID and SHOPIFY_PARTNER_API_ACCESS_TOKEN for active subscription lookup. Plan prices, limits and trials have not been selected. After configuring and testing at least one hosted plan and the Partner API, explicitly set REELTAP_ENFORCE_SUBSCRIPTION=true to require a confirmed active subscription for new imports/uploads, publishing, playlist changes, social sync and activation of analytics. The check uses activeSubscription, caches only active results for five minutes, and distinguishes unavailable from no subscription. Existing storefront content, data access, unpublishing, deletion, disconnect and privacy requests remain available. No prices or usage charges are hardcoded; monthly usage-attempt quotas are optional, and storefront removal on cancellation is not enabled. Validate Partner API version/schema, hosted pricing, subscription changes and cancellation before public release.

## Current bounds and limitations

- Default Liquid discovery scans up to 50 entries and displays up to 25. Curated and smart playlist references let merchants target other items. Smart refresh scans up to 1,000 videos and 200 playlists per shop; validate throughput and extend pagination before larger catalogs.
- Shopify Files selection is bounded; staged uploads accept MP4/MOV/WebM up to 250 MB, subject to Shopify's own limits. Bytes upload from the browser directly to Shopify. Processing can be asynchronous.
- Native captions and interactive product hotspots work with Shopify-hosted video; third-party embeds retain provider controls, consent requirements, music rights, regional and availability constraints. Imported URL syntax does not guarantee playback.
- Cart addition uses Shopify Ajax Cart with locale-aware paths; cart count refresh and reeltap:cart-updated integration hooks are included. Theme-specific cart drawers and checkout behavior require cross-theme testing.
- Storefront styles are scoped; native playback respects reduced motion. WCAG 2.2 AA and performance targets remain acceptance criteria, not certified results.

## Production preflight

Run npm run preflight with the production environment injected before deploying. It reports missing/invalid configuration without printing secret values. A passing preflight is not a provider approval or a live-store test.

## Verification

See [RELEASE_QA.md](RELEASE_QA.md). Do not deploy to production until dependency-backed checks, Shopify configuration and real-store acceptance pass. A source merge is not a release approval.

## Product experience update

See [roadmap status](PRODUCT_ROADMAP_STATUS.md) for new workflows and limits. Deploy the new app-owned metaobject definitions and run Prisma migrations before using widget presets, social metadata, campaigns or UGC. Campaign times are UTC, scheduled by the existing cron; no exact-time guarantee. UGC submissions can be public URL references or explicitly enabled direct Shopify file uploads and are never published automatically. Verify provider cover use and privacy before live release. The CTA experiment is off by default and only assigns sessions with applicable consent. Product attribution is available for new/reconciled order snapshots; legacy rows can lack product IDs.

## Advanced commerce configuration

- In Widgets, explicitly enable next-video metadata preload, native mini-player, assisted checkout signals or the CTA experiment per preset. The mini-player persists only within the current document. The paginated feed uses Shopify section rendering and retains one page at a time. Product pages can use an app-owned product index; rebuild it from Content health or allow the configured scheduler to progress. Limits and fallback behavior are in PRODUCT_ROADMAP_STATUS.md.
- In Creators & UGC, file uploads are off until the merchant creates an upload-enabled link. Declared maximum size is 25 MB with 20 upload attempts per link. Shopify Files may expose a CDN URL before review; use only non-private authorized media and remove rejected/orphaned files via Shopify Content. An approval imports a draft, not a published video.
- Configure REELTAP_PLAN_LIMITS_JSON with the actual Shopify subscription item handles and all five operation categories. Counters represent reserved attempts, including failed or duplicate attempts, in UTC calendar months. They are not successful-video counts or usage charges. Leave the variable unset until commercial policy is approved.
- AI is off by default. Enable only with approved provider terms, OPENAI_API_KEY, an appropriate model for each chosen mode, configured subscription enforcement and plan quotas. The editor sends only a deliberately selected authorized file; no background download of social videos. Verify timestamp output support and provider costs/data handling before activation.
- Social diagnostics are off by default. Set REELTAP_SOCIAL_HEALTH_ENABLED=true to use official oEmbed diagnostics. For Instagram configure a currently supported META_OEMBED_GRAPH_VERSION or META_GRAPH_VERSION. Availability signals do not guarantee playback; auth/rate/network errors remain unverified.
- Direct merchandise reporting uses explicit refunded line subtotals alongside retained quantities, avoiding double subtraction. Cash-only adjustments remain unallocated. Creator commission figures are estimates, not payable balances. Assisted checkout signals are separate from direct paid-order reporting; they require consent and same-tab storage availability. CTA results are exploratory, with minimum observation and imbalance checks.
