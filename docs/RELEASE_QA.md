# Release verification matrix

## Completed offline checks

- Ten dependency-free Node tests (social URL validation, captions, timed cues, smart playlists, analytics validation and decimal attribution): passed against Git-verified source and test files.
- Four SQLite migrations: applied in sequence to an in-memory SQLite database using Git-verified SQL; integrity_check returned ok and all nine application tables were created.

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
- [ ] Verify hosted App Pricing and subscription changes; agree on plan pricing/entitlements and implement enforcement if needed.
- [ ] Verify privacy/data-request handling, protected customer data access, rights to content and music, app listing and Shopify review requirements.
- [ ] Configure secure persistent hosting, backups, secret rotation, cron, monitoring and recovery.

No CI or production-store pass is claimed until actual results are recorded. Pricing, provider approvals and deployment are external release dependencies.
