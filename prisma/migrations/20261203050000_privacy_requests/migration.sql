CREATE TABLE "ReelPrivacyRequest" ("id" TEXT NOT NULL PRIMARY KEY,"shop" TEXT NOT NULL,"requestRef" TEXT NOT NULL,"orderHashes" TEXT NOT NULL,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,"resolvedAt" DATETIME);
CREATE INDEX "ReelPrivacyRequest_shop_createdAt_idx" ON "ReelPrivacyRequest"("shop","createdAt");
CREATE INDEX "ReelPrivacyRequest_resolvedAt_idx" ON "ReelPrivacyRequest"("resolvedAt");
