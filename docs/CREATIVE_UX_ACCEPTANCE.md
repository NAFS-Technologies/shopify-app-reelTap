# ReelTap creative commerce experience

Design principles: native Shopify chrome and action controls; custom visual surfaces only for media, timeline, layout preview and storefront player. Real merchant content, no fabricated metrics or decorative placeholder video cards. Use calm contrast, meaningful whitespace, one dominant action, short text, contextual advanced controls, restrained motion and visible keyboard focus. Existing auth, scopes, database, product/variant/cart/consent and billing contracts remain unchanged.

## Implementation scope
- Overview: unified performance strip, actionable issues only and actual recent media.
- Library: status tabs are the single status filter, selection mode, contextual bulk actions, editorial thumbnails, on-demand muted native hover preview, shared Shopify modal for source selection.
- Import: one selected source at a time with existing upload, file and social workflows; upload cancellation and status feedback.
- Studio: dark media canvas, separated timing tools, selectable tagged product at playhead, no duplicate publish checkbox or save button. Native save bar and resource picker retained.
- Widgets: layout / customize / add to store, all existing variants retained, real library covers, no fake video samples, isolated device canvas rendering the actual storefront CSS and class structure, existing Shopify theme editor placement.
- Playlists: generated editable IDs for new records, existing IDs preserved, reorder controls and smart rules.
- Schedule: agenda and calendar in the authoritative Shopify store time zone; UTC persistence and explicit validation of ambiguous/nonexistent daylight-saving times. When Shopify cannot report the zone, show existing schedules in UTC but block new scheduling.
- Analytics: quieter period controls, commerce-first metrics with estimation caveats, separate reports/inbox/creator estimates views.
- Settings: grouped destinations, shorter integration status, diagnostic controls disclosed.
- Storefront: quieter toolbar and icon actions, product hierarchy, existing playback and commerce contracts, accessible hit areas and reduced-motion opt-out.

## Mandatory release acceptance
1. Offline validation, dependency audit, typecheck, lint and build; Chromium and WebKit fixture regression, including actual standalone React widget canvas and gallery components at 320/390/768/1024/1440px.
2. Real Shopify host: open shared import modal from Overview and Library; navigation, cancel and focus restoration. Test all import sources, success and failures.
3. Video edit: publish/unpublish, save/discard, select tagged product, move cue, captions, covers, resource picker, narrow/mobile and keyboard. Confirm native save-bar visibility.
4. Widgets: every layout family and variant; new/existing saved settings, previews, theme editor placement, no unsaved data loss.
5. Playlist create with generated/custom ID, duplicate ID error, saved ID stability; all playlist rules and reordering.
6. Verify actual storefront video autoplay, swipes, selected variants, cart success/failure, bag, captions, share and mini-player on physical iOS and Android; desktop and 320px layout, reduced motion, keyboard and screen reader. Measure Web Vitals; target WCAG 2.2 AA.
7. Verify production host build SHA matches merged main, Shopify app version published and storefront shows the new player.

## Explicit limitations
Not a full Shopify App Window migration: separate iframe save-bar and resource picker remain host-specific acceptance work. The widget canvas uses the shipped CSS and real content, but cannot render merchant Liquid/theme context, live cart or provider embeds. The Shopify theme editor remains the source of truth. The standalone admin fixture exercises actual components and shared styles, not authenticated Shopify host chrome or live merchant data. No production runtime deployment mechanism or private deployment credentials added. Do not infer live acceptance from source changes or CI alone.
