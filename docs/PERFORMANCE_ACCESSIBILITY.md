# Performance and accessibility acceptance

Keep video and iframe requests lazy. Only one native preview globally; previews stop after 4.5 seconds and have pause/resume controls. Prefetch remains opt-in, respects reduced motion and Save-Data. Product media GraphQL requests are chunked. New CSS is scoped to ReelTap. Native modal, keyboard control, caption control and focus restoration must be tested with the actual theme.

Test before/after with no widget, 5 cards, 25 cards, all layouts and an open player. Record LCP, CLS, INP, transferred bytes, request count and memory. Target storefront CWV at p75: LCP ≤2.5s, CLS ≤0.1, INP ≤200ms; measure real stores, not fixtures. Test 320px reflow, 200% zoom, keyboard, screen readers, reduced motion, caption support and focus not obscured. Check WCAG 2.2 AA contrast and target sizing in the actual theme. Do not claim conformance until audit passes.
