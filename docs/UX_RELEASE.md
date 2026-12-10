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

When building a runtime image, pass the deployment’s HTTPS app URL as the `SHOPIFY_APP_URL` build argument along with the full commit as `REELTAP_BUILD_SHA`. React Router uses the app hostname when validating embedded form submissions behind the TLS proxy. The existing healthz body remains "ok"; it adds X-ReelTap-Revision only for a valid full SHA. Run node scripts/verify-runtime.mjs https://reeltap.stores.nafs.tech/healthz FULL_GIT_SHA after the host deployment. Missing or mismatched revision is a failed verification, not a reason to invent a deployment result. No host credential or deploy hook is added.

Real store, iPhone Safari, Android, screen readers, 200% zoom and actual Web Vitals still require acceptance in the merchant environment.

Dependency security: CI now reports production-only npm advisories separately. The prior install reported 24 total vulnerabilities (22 high, 2 moderate), which include the development dependency graph. The audit report is informational until actual affected packages and supported upgrades are reviewed; a green build is not a security audit pass.

## Acceptance follow-up

- Resolve published playlist preview by its saved Shopify reference IDs in stored order, rather than guessing from the first library batch. Distinguish loading, empty and failed requests.
- Include preset handles in dirty-state comparison; persist normalized settings after save. Protect active saves against navigation. Add an in-app focus mode that expands the native preview without destroying editor state. Read-only widget playback now includes saved captions.
- Re-evaluate privacy-dependent UI when the Shopify consent API finishes loading, without fabricating a consent event. Native and TikTok autoplay do not start while the document is hidden.
- CI exercises actual locally generated video in Chromium and WebKit, in addition to the original commerce fixtures. These are browser emulations, not a physical iPhone, Android Chrome or real Shopify theme test.
- Report exact application-host build revision separately after Shopify publication. This does not deploy the application host and does not label an unverified runtime as current.
- Shopify's App Window currently uses a separate iframe with different save-bar handling. Keep the existing native editor and focus mode until host-specific close protection and nested resource pickers can be tested. Reference: https://shopify.dev/docs/api/app-home/latest/app-bridge-web-components/app-window and https://shopify.dev/docs/api/app-home/latest/app-bridge-web-components/save-bar.

## Additional regression fixes

PR #20's verified native playback fixtures, on-demand playlist preview, caption-aware read-only preview, focus mode and runtime report are retained. The follow-up synchronizes cart counts between widgets, persists caption preference within the current document, guards late provider events, preserves product labels on discard, prevents looping during mobile shopping, and improves shopping bag contrast and panel sizing. Presets explicitly selecting all videos override the local playlist filters. Playlist editing now retains saved state and guards active saves and unsaved navigation. Added a multiple-widget cart/caption regression fixture. CI gates high-severity production dependency advisories and reports development-inclusive advisories separately. No additional hosting, credentials, paid service or merchant data changes. The public exact storefront probe has not been installed. The prior released Shopify version is aura-58e8bfc-47127496318-1; later publication and actual runtime revision require separate checks. Native media playback in Linux WebKit is not a physical iPhone test.
