import type { Config } from "@react-router/dev/config";

const appUrl = process.env.SHOPIFY_APP_URL;
const origin = appUrl ? new URL(appUrl) : undefined;

export default {
  // The TLS proxy connects to React Router over HTTP. Allow only this app's
  // configured HTTPS host so embedded form submissions keep CSRF protection.
  allowedActionOrigins: origin?.protocol === "https:" ? [origin.host] : [],
} satisfies Config;
