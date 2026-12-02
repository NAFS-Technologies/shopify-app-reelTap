# Release verification matrix

## Completed offline checks

- Previous offline verification: sixteen dependency-free Node tests passed against Git-verified sources, including retained merchandise and stale order snapshots.
- This update: three billing decision tests passed on Node 22.16.0 after matching the committed source and test blob hashes. Four configuration preflight scenarios (unlinked app, valid settings, pricing disabled with enforcement, incomplete TikTok credentials) also passed against the committed preflight script, using disposable fixture configuration and no real credentials. Reproducible tests are included in the repository.
- Three Chromium fixture runs (1280px, 390px tracking on, 390px tracking off): passed against the Git-verified storefront JS. No actual Shopify/third-party requests, video streaming or Liquid rendering were performed. The fixture exercises modal behavior, variant selection, timed hotspot/caption controls, single/multi-add, failures, consent, lazy iframe creation and focus return.
- Reproduce with npm run validate:offline, python scripts/check-migrations.py and python scripts/storefront-smoke.py. Local Chromium 144 ran the fixtures with Playwright 1.57.0. The test fixture does not use the actual Liquid/CSS, provider media, or a Shopify store.
- All six SQLite migration files and the migration-check script match their Git blob hashes. Applied in-memory in sequence; integrity_check returned ok and all ten application tables plus reconciliation columns were present.

## Required CI and development-store checks

- [ ] Install dependencies, generate Prisma client, run tests, typecheck, lint and production build.
- [ ] Validate Shopify app configuration, metaobject definitions and extension schemas with Shopify CLI.
- [ ] Install, update, uninstall and reinstall on a development store; verify offline session refresh and shop isolation.
- [ ] Upload each supported format directly to Shopify; check oversized/unsupported files, interrupted upload and delayed processing.
- [ ] Import, deduplicate, curate, publish, unpublish and delete native and social videos. Confirm drafts never appear in public feeds.
- [ ] Verify Meta professional-account discovery and permission errors; validate TikTok authorization, expiry, refresh, revocation and duplicate callbacks.
- [ ] Exercise scheduler with multiple shops, pagination, concurrent invocations, failed providers, and stale leases.
- [ ] Test all layouts on a current Dawn-style theme and at least one other theme; verify product availability, variant selection, multi-add, locale paths, cart refresh and share links.
- [ ] Test iOS Safari, Android Chrome, desktop Safari/Chrome/Firefox, keyboard navigation, focus return, reduced motion, zoom, captions and screen readers; audit against WCAG 2.2 AA.
- [ ] Test viewport loading, video pause and unload, page speed and layout stability; compare with widget disabled.
- [ ] Test consent opt-in/opt-out, pixel events, duplicate webhooks, cancelled/test orders, multiple currencies and data deletion.
- [ ] Configure hosted plans and confirm no-charge development-store billing, active subscription, cancellation, provider failures and opt-in paid-action enforcement. Keep privacy, removal and existing published content accessible. Plan-specific quotas remain a pricing decision.
- [ ] Verify privacy/data-request handling, protected customer data access, rights to content and music, app listing and Shopify review requirements.
- [ ] Configure secure persistent hosting, backups, secret rotation, cron, monitoring and recovery.

The current environment cannot resolve github.com or registry.npmjs.org, and GitHub reports zero CI runs. PR #1 is ready for review to trigger CI; merge still requires successful build and review. No CI or production-store pass is claimed until actual results are recorded. Pricing, provider approvals and deployment are external release dependencies. Run npm run preflight to identify missing production configuration.

## Product experience regression gates

- [ ] Verify global search, filters and cursor navigation against large libraries; bulk partial failures and Shopify API throttling.
- [ ] Verify preset metaobjects, merchant theme settings fallback, responsive previews, color contrast, all layouts, consent-gated covers and translations in Shopify.
- [ ] Test native preview, timeline, captions, hotspot drag/keyboard placement and actual video aspect ratios.
- [ ] Validate social history cursors, expired thumbnails, duplicate behavior and provider permission errors.
- [ ] Test scheduler campaign timing, expiry, retries, cancellation and UGC intake abuse prevention/moderation.
- [ ] Test in-player bag removal, real themes, consent withdrawal, CTA experiment assignment, product attribution and formula-safe CSV.
- [ ] Repeat dependency-backed CI, Shopify CLI validation, live store and device accessibility testing before production.

## Advanced commerce verification

- Latest advanced release: 27 distinct focused logic/source checks passed across the isolated JavaScript harness and Node's UGC validation tests; the staged URL test was run in Node because the isolated harness lacks URL. This is not an npm full-suite run or a dependency-backed build. Shopify configuration and API use were reviewed against relevant official docs.
- 15/15 SQLite migration statements/files applied sequentially to an in-memory SQLite database after matching each Git blob hash; integrity_check returned ok, 16 application tables and the new required columns verified.
- [ ] Run the updated storefront smoke tests and verify new cross-page playback, mini-player focus/scroll restoration, cancellation of pending page loads, cart drawer integration and theme rendering on real stores.
- [ ] Verify public upload limits and moderation, CDN disclosure, revocation, orphan cleanup, rights handling and provider-side upload constraints.
- [ ] Verify AI provider models, request size limits, quota races, failed requests, and approved processing/data handling.
- [ ] Verify actual refund payloads, paid-order attribution, same-tab consent-gated checkout signals and experiment session measurements.
- [ ] Validate social oEmbed endpoints, new metaobject definitions, product-index backfill and store-specific API throttling.
- [ ] Full dependency-backed build, Shopify CLI validation, security/accessibility audit, real devices and store acceptance remain required before deployment.
