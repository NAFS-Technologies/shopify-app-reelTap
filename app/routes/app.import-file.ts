import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { requireActivePlan } from "../reeltap/pricing.server";
import { reserveUsage } from "../reeltap/quota.server";
import { importFile } from "../reeltap/shopify-content.server";

export async function action({ request }: ActionFunctionArgs) {
  const { admin, session } = await authenticate.admin(request);

  try {
    const form = await request.formData();
    const file = String(form.get("file") || "");
    const title = String(form.get("title") || "");
    await requireActivePlan(admin, session.shop);
    await reserveUsage(admin, session.shop, "imports");
    const imported = await importFile(admin, file, title);
    return Response.json({ message: imported ? "Video imported as draft." : "Video already exists.", error: false });
  } catch (error) {
    return Response.json({
      message: error instanceof Error ? error.message : "The video could not be imported.",
      error: true,
    }, { status: 400 });
  }
}
