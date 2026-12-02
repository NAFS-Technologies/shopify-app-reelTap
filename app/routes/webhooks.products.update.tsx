import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  // Verify webhook HMAC; never log raw product payloads or merchant data.
  await authenticate.webhook(request);
  return new Response(null, { status: 200 });
};
