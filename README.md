# ReelTap — Watch. Tap. Shop.

A Shopify-native shoppable video app. Video assets live in Shopify Files or play through official Instagram and TikTok embeds; no dedicated media server, external video storage, PostgreSQL, or Redis is required.

## Development

Use Node 22.12+, npm, and Shopify CLI.

```sh
npm install
npm run setup
npm test
npm run typecheck
npm run lint
npm run build
npm run dev
```

Link a development app and store with Shopify CLI before installing. See [configuration, deployment and release gates](docs/REELTAP_SETUP.md) and [.env.example](.env.example). For fixture checks run npm run validate:offline, python scripts/check-migrations.py, and python scripts/storefront-smoke.py (Playwright required). See [release QA](docs/RELEASE_QA.md) for the verification matrix.

## Feature overview

- Shopify Files selection and staged browser-to-Shopify uploads.
- Manual Instagram/TikTok URL imports without social login; optional authorized discovery/sync.
- Curated and smart playlists, product tagging, native video captions and timed product hotspots.
- Carousel, grid, stories, floating, banner and Watch & Shop feed layouts.
- Variant selection, quick view, multi-item cart, share links, keyboard/touch navigation.
- Consent-aware pixel tracking, direct tagged paid-order attribution and analytics dashboard.
- Shopify-hosted pricing page and Partner subscription status integration.

This branch is a release candidate implementation, not an installed, audited, or App Store-approved application. Provider credentials, pricing configuration, dependency-backed checks and development-store acceptance remain release gates.

See [product experience roadmap status](docs/PRODUCT_ROADMAP_STATUS.md) for newly implemented workflows and outstanding feature limits.

The advanced commerce release includes paginated playback, product indexing, optional native mini-player, direct UGC uploads, opt-in AI assistance, creator estimates, usage limits, and additional consent-aware reporting. See docs/PRODUCT_ROADMAP_STATUS.md for boundaries and docs/RELEASE_QA.md for unverified release gates.

## Launch package

PRs 4–15 add release hardening, native merchant workflows, guided setup, maintenance, additional layouts, frame tools, reporting and launch materials. See [launch checklist](docs/launch/APP_STORE_CHECKLIST.md), [merchant guide](docs/MERCHANT_GUIDE.md) and [operational runbook](docs/OPERATIONS.md). The public landing page is implemented but not deployed. Launch documents are drafts, and the listing, screenshots, pricing and policies require approval and live validation.
