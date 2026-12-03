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

## Follow-up audit

The original UX release at 3050b5f passed offline/configuration, dependency-backed build and Chromium fixture jobs; the separate Shopify extension publication job also succeeded. The health check in that pipeline is not an application-host deployment or commit verification.

Follow-up fixes:
- Small-screen featured dock, compact accessible variant choices with a native select fallback for large option sets, actual submit targeting, sold-out states, selected prices, focus restoration and safe cart-count updates.
- Cart results still update the cart but do not announce stale feedback in a newly opened video; added fixtures for delayed completion, 320px mobile and immersive desktop, using actual scoped extension styles and toolbar structure.
- Visual caption drafts preserve partial input (including spaces and temporarily incomplete timestamps), block invalid saves and retain raw source editing. Short-video cues are bounded.
- Saved publication status is distinguished from a local pending edit. Native save bar, route blockers and before-unload guard protect unsaved video/widget edits.
- Widget cards support authenticated read-only native playback and tagged product preview; Shopify theme editor remains the actual storefront preview. New preset drafts retain stable handles. Full-width native app pages provide additional editing space.

A separate Shopify App Window remains intentionally deferred until the real Shopify host can verify dirty-state protection and the resource picker. Shopify documents the full-screen App Window, but host-specific save-bar/close and nested picker behavior must be validated before making it the editor default.

Runtime revision verification: when building the application Docker image, pass the exact checked-out full commit as build argument REELTAP_BUILD_SHA. The existing healthz body remains "ok"; it adds X-ReelTap-Revision only for a valid full SHA. Run node scripts/verify-runtime.mjs https://reeltap.stores.nafs.tech/healthz FULL_GIT_SHA after the host deployment. Missing or mismatched revision is a failed verification, not a reason to invent a deployment result. No host credential or deploy hook is added.

Real store, iPhone Safari, Android, screen readers, 200% zoom and actual Web Vitals still require acceptance in the merchant environment.

Dependency security: CI now reports production-only npm advisories separately. The prior install reported 24 total vulnerabilities (22 high, 2 moderate), which include the development dependency graph. The audit report is informational until actual affected packages and supported upgrades are reviewed; a green build is not a security audit pass.

## Final acceptance follow-up

Lifecycle fixes synchronize cart counts across widgets, preserve same-document caption preferences, handle delayed consent API readiness, prevent hidden-page provider autoplay, stop native loops during shopping, and correct preset source precedence. Admin changes protect in-progress saves and manual handles, avoid creating the same playlist twice, and fetch previews from the selected playlist's actual references on demand, rather than loading all playlist media upfront. The preview remains read-only and bounded.

The browser job runs focused WebKit and Chromium fixtures and generates its silent synthetic H.264 clip locally using FFmpeg. A media test skips explicitly when the engine does not advertise the codec; the actual playback scenario otherwise must pass. Linux WebKit is not physical iPhone Safari. Production high-severity dependency advisories are gated; development-inclusive advisories are separately reported. The previous Shopify version aura-58e8bfc-47127496318-1 was confirmed released by the deployment logs. That does not prove the live theme has a ReelTap block or the application host has the matching build. Use the existing scripts/verify-runtime.mjs after the actual host deployment. The static storefront UI marker helps identify the immersive UI family; it is not a git SHA. An automated exact live storefront probe has not been installed.

The separate Shopify App Window remains deferred for editable workflows because the host's form-backed save bar, close guard and nested resource picker need real admin acceptance. Preserve the current embedded editor and save safeguards until that test is possible. No external paid services or merchant content changes were made.
