import db from "../db.server";

const version = "1.0";

export function dataAgreementRequired() {
  return process.env.REELTAP_REQUIRE_DATA_AGREEMENT === "true";
}

export async function pendingDataAgreement(shop: string) {
  if (!dataAgreementRequired()) return null;
  const accepted = await db.reelDataAgreement.findUnique({
    where: {shop_version: {shop, version}},
    select: {version: true},
  });
  return accepted ? null : version;
}

export async function acceptDataAgreement(shop: string, staffId: string, submittedVersion: FormDataEntryValue | null) {
  const pending = await pendingDataAgreement(shop);
  if (!pending) return;
  if (!staffId || submittedVersion !== pending) {
    throw new Error("Review and accept the current Merchant Data Processing Agreement before enabling tracking.");
  }
  await db.reelDataAgreement.upsert({
    where: {shop_version: {shop, version: pending}},
    create: {shop, version: pending, staffId},
    update: {},
  });
}
