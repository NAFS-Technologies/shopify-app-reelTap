# ReelTap product experience release — roadmap status

This release builds on merged PR #1. Changes are source implementations, not a verified Shopify deployment.

| Prior roadmap | Implemented in this release | Remaining limitations |
| --- | --- | --- |
| Admin experience / library | Polaris-based visual grid and list, cross-library title search, status/source filters, bulk publish/unpublish/label, overview checklist | UI polish, global counts, optimistic updates and full merchant usability testing |
| Visual editor | Native video preview, playhead and timeline, drag/keyboard hotspot coordinates, VTT preview, product suggestions, browser unload warning | Frame extraction and automated caption creation not included; validate non-vertical alignment and real media |
| Widget builder | Saved Shopify metaobject presets, mobile/desktop layout preview, sizes, spacing, colors, text contrast, playback controls and Shopify theme editor links | Actual theme rendering and selection from full playlist catalog require validation |
| Storefront player | Optional one-at-a-time muted native card previews, progress, resume within page, volume preference, in-player bag and item removal, extra cart refresh event, localized controls | No true virtualized continuous swipe feed, next-video prefetch, mini-player persistence, or universal theme cart-drawer integration |
| Large libraries | Indexed title lookup and cursor paging, full-library playlist picker, paginated Shopify Files; smart scans up to 2,000 | Default Liquid scan still 50, widget limit 25, smart playlists still bounded scans; no unlimited indexed storefront feed |
| Social metadata | Provider captions, creator, date and expiring authorized covers; historical cursor import buttons | Older cover refresh is bounded to imported pages; API permissions and cursor behavior require real accounts; no arbitrary TikTok username scraping |
| Product matching | Deterministic product title/vendor/SKU suggestions, merchant confirmation | No AI image/video recognition or automatic tagging without approval |
| Automation | UTC publish/unpublish schedules, scheduler retries, creator and sales-ranked playlists, paginated content diagnostics | No external alerts, automated unavailable-social detection, collection-rule indexing or guaranteed exact campaign execution time |
| Analytics | Period comparison, event funnel, formula-safe CSV, product-level attribution for new/reconciled order lines | No visitor-level assisted conversions, cash-only refund allocation, historical product backfill, automated email or creator commission accounting |
| Localization | English, Bengali, Arabic storefront labels, RTL layout/keyboard direction, Shopify Liquid money and cart paths | Custom merchant content and admin UI translations not included; Shopify Markets and locale rendering need validation |
| Additional widgets | Reviews, look, sticky and hero presentation variants using existing video widget | No native product-media gallery replacement, full video background hero or recently watched widget |
| Creators / UGC | Expiring, revocable submission link for public social URLs, rights attestation, moderation, approved draft import | No customer file upload, full creator profile/contract/commission system or external notification service |
| A/B | Optional consent-gated session CTA label split and separate widget metrics | No statistical winner calculation, multi-variable experiments or automatic rollout |
| AI and commercial plans | Existing consent-aware text matching, hosted App Pricing and active subscription checks | AI vision/caption provider, selected pricing tiers and enforceable per-plan quotas remain outstanding |
| QA | New logic tests, JS syntax checks, migrations and release checklist | Full dependencies, Shopify CLI, Liquid rendering, physical devices, performance, WCAG and provider validation remain release gates |

No PostgreSQL, Redis, separate video storage or mandatory social OAuth added. Existing SQLite holds only operational records; content and presets remain Shopify-owned. Never publish UGC without merchant review. Store owner must finalize rights wording, privacy policy, commercial pricing and provider approvals.

## Advanced commerce release

| Feature | Source implementation | Remaining boundaries |
| --- | --- | --- |
| Feed and product targeting | Shopify paginated all-videos feed; section rendering navigates between populated pages without closing the player; one page of cards/templates retained; app-owned product reference index with incremental backfill | Shopify pagination ceiling (25,000 items), page size up to 25, product index up to 50 references. Empty filtered pages require normal page navigation; smart playlist scans remain bounded. |
| Playback and cart | Optional native mini-player within the current document, next-video metadata preload, Dawn-style closed cart drawer refresh and integration events | No cross-document mini-player, no prefetch guarantee, no universal third-party cart drawer compatibility. Social playback remains provider-controlled. |
| UGC files | Opt-in staged direct upload, declared maximum 25 MB, expiring/revocable intake, up to 20 upload attempts per link, merchant moderation | Shopify CDN files can be public before moderation. Validate signed-upload limits and processing; rejected or abandoned files must be reviewed and removed in Shopify Files. |
| AI | Optional authorized frame recognition and catalog suggestions, original audio/video transcription, timed WebVTT draft generation with compatible provider models | Merchant supplies the file; not automated whole-video frame scanning. No provider called in offline tests; paid usage requires explicit config. |
| Creator terms | Approved external agreement reference, current commission rate and last-30-day estimates | No contract generation/signature, historical payout ledger or automated payments. |
| Analytics | Explicit line-refund merchandise reconciliation, consented browser-tab CTA experiment with score intervals and imbalance check, opt-in same-tab assisted checkout signals | Unallocated cash refunds, tax, shipping and missed webhooks cannot be assigned reliably. Assisted checkout events are not verified paid revenue. No causal sales or automatic winner claim. |
| Health | Optional bounded official social embed diagnostics, scheduler cursor and cached results, manual content-health action | Provider errors are not confirmed playback failures; actual account/access and regional behavior require testing. No automatic unpublish. |
| Billing | Atomic monthly attempt-based plan allowances for imports, syncs, widget creation, UGC upload and AI requests | Actual Shopify plans and allowance values must be selected/configured; no usage-based charges enabled. |

Source-code release only. No PostgreSQL, Redis or separate video store. Live build, Shopify CLI validation, credential-dependent workflows, physical-device testing and WCAG 2.2 AA audit remain open release gates. The previous implementation table is retained as historical context; the advanced release rows supersede it where applicable.
