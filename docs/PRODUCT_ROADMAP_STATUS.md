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
