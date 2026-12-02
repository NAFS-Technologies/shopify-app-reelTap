# Theme cart integration

Preset setting: Dawn-style updates the matching closed drawer and cart bubble from Shopify bundled sections. Events mode does not replace theme DOM and emits cart:refresh. Custom mode emits reeltap:cart-updated only. Every mode publishes reeltap:cart-updated with cart and sections. Do not open a separate drawer automatically while the ReelTap dialog is open. Integrate custom themes by listening for that event and refreshing their own cart UI without moving focus.

Use actual Shopify Ajax Cart endpoints with locale-aware paths. ReelTap serializes its own cart operations and supports add, quantity changes and removal. Other apps can still change the cart concurrently. Do not retry ambiguous network failures automatically. Verify Dawn, the merchant's customized theme and a second unrelated theme with sold-out variants, add/remove, quantity updates, keyboard, localized routes and mobile Safari. Fixture tests are not universal theme verification.
