# Security review and release gates

Threat model: merchant routes authenticate through Shopify Admin; shop identity comes from authenticated session, not request inputs. Public intake tokens are random, hashed in storage, revocable, and expire. Public JSON/form bodies are capped while streaming. Same-origin checks fail closed when the app URL is missing. Intake and analytics rate limits are process-local and bounded; deploy a managed edge rate limiter too. Do not rely on the public pixel ingestion key as proof of a genuine shopper event. Paid order records derive from authenticated webhooks, but cart-line attribution tags can still be forged by a client. Do not use estimates for automatic payouts.

Verify tenant A cannot read or mutate tenant B's files, product references, presets, campaigns, reports, upload tickets, OAuth state, UGC, privacy requests, or usage. Verify forged HMAC, invalid app session tokens, replay, revocation, uninstall races, expired links, abuse and malformed/oversized payloads. Run authenticated integration tests against two dev shops before release.

Use restricted secrets, HTTPS, encrypted volume/backups, no raw body or token logging. Confirm UGC file visibility and legal/privacy requirements. This is a source hardening review, not a completed penetration test.
