"""Offline checks for source configuration. Not a substitute for Shopify CLI."""
import json, re, tomllib
from pathlib import Path
root = Path(__file__).resolve().parents[1]
app = tomllib.loads((root / "shopify.app.toml").read_text())
assert app["name"] in {"ReelTap", "ReelTap for Aura"} and app["embedded"] is True
for sub in app.get("webhooks", {}).get("subscriptions", []):
    route = sub["uri"].strip("/").replace("/", ".")
    assert any((root / "app/routes" / (route + ext)).exists() for ext in (".ts", ".tsx")), route
theme = root / "extensions/reeltap-theme"
for path in theme.glob("blocks/*.liquid"):
    source = path.read_text()
    schema = json.loads(source.split("{% schema %}", 1)[1].split("{% endschema %}", 1)[0])
    ids = [s["id"] for s in schema.get("settings", []) if "id" in s]
    assert len(ids) == len(set(ids)), path
    for key in ["javascript", "stylesheet"]:
        if schema.get(key):
            assert (theme / "assets" / schema[key]).is_file(), schema[key]
locales = [json.loads(p.read_text())["reeltap"] for p in theme.glob("locales/*.json")]
assert locales and all(set(l) == set(locales[0]) for l in locales)
for p in [*theme.glob("blocks/*.liquid"), *theme.glob("snippets/*.liquid")]:
    keys = re.findall(r"""['"]reeltap\.([a-z_]+)['"]\s*\|\s*t""", p.read_text())
    assert set(keys) <= set(locales[0]), (p, set(keys)-set(locales[0]))
for path in root.glob("extensions/*/shopify.extension.toml"):
    tomllib.loads(path.read_text())
tomllib.loads((root / "shopify.web.toml").read_text())
print("PASS local TOML, block schema JSON, extension asset references, webhook routes, locale keys")
