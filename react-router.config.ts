import type { Config } from "@react-router/dev/config";

const shopifyAppUrl = process.env.SHOPIFY_APP_URL;

export default {
  // The HTTPS proxy forwards app requests to the HTTP server inside the container.
  allowedActionOrigins: shopifyAppUrl ? [new URL(shopifyAppUrl).host] : [],
} satisfies Config;
