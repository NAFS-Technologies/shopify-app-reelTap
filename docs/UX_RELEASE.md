# ReelTap immersive UX release

Scope: one coordinated source-code release. Shopify app-native navigation (Overview, Videos, Widgets, Analytics, Settings), contextual routes, action-led overview with measured engagement trend, library source chooser and filters, a focused preview/timeline studio with contextual editing, four-step visual widget wizard, video-first mobile player with product strip and expandable shopping mode, desktop split player, collection cover cards, publishing calendar, filtered moderation, report tabs, grouped settings and searchable help. Existing routes, video data, all layout variants, permission checks, quotas, attribution and consent behavior are retained.

Implementation decisions:
- The editor is a responsive in-app workspace rather than Shopify App Window until its full-screen host integration is tested. Native contextual save bar remains.
- Import source picker is a modal; the selected upload/import workflow opens on its existing route.
- Preview uses real available covers, not a full rendered live theme; sample cards are clearly labeled. Placement is performed in Shopify theme editor, never silently published.
- New presets can inherit theme text/background; existing presets remain unchanged unless edited.
- Native video is prioritized on mobile. A featured product strip leads to the shopping panel. Eligible single default-variant products have a quick-add action. Other variants use the existing forms. Social playback remains provider-controlled.
- Existing scheduling/creator/AI rights checks and technical options are retained; secondary workflows are progressively disclosed.
- No new paid service, database, social scope, or merchant content changes are introduced.

Acceptance:
- CI must run the dependency-backed typecheck, lint, build, offline checks and expanded browser fixtures before release.
- Test all navigation routes, keyboard access, dirty-state and save failures, video dragging/keyboard trims, caption entry and raw VTT, all widget layouts, back/forward step changes and saved preset placement.
- Test real themes and iPhone/Android desktop/mobile, 320px reflow, 200% zoom, screen-reader focus, variants, stock, cart success/failure, add/multi-add, consent withdrawal, iframe fallback, RTL and reduced motion.
- Measure actual storefront CWV and rendering. This source release does not certify WCAG 2.2 AA or guarantee cross-theme compatibility. Do not claim live merchant validation until tested.
