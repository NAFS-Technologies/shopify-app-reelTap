# CI recovery and release build

The source repository has an npm workspace but no committed lockfile yet. From an online Node 22.12+ environment run npm install, commit the generated package-lock.json, then use npm ci. Do not substitute a fabricated lockfile.

GitHub Actions reports zero runs. An administrator should verify Settings → Actions → General allows this repository's workflows and the selected pinned actions; confirm organization policies and runner/billing availability. Trigger ReelTap CI manually from Actions and inspect all three jobs. Changes made by an integration may not trigger workflow runs depending on its credential type. No settings change is claimed here.

Run npm run validate:offline, npm run setup, npm run typecheck, npm run lint, npm run build. After installing Shopify CLI and linking a development app, run npm run validate:shopify. The latter performs Shopify configuration validation and extension build/Theme Check. Do not deploy during validation.

The concrete shopify.web.toml replaces the unused upstream template. Upstream JavaScript conversion workflow is removed because ReelTap is a TypeScript application. No production credentials are needed by ordinary CI.
