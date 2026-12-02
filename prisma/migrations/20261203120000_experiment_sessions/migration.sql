CREATE TABLE "ReelExperiment" ("id" TEXT NOT NULL PRIMARY KEY,"shop" TEXT NOT NULL,"widget" TEXT NOT NULL,"variant" TEXT NOT NULL,"converted" BOOLEAN NOT NULL DEFAULT false,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "ReelExperiment_shop_createdAt_idx" ON "ReelExperiment"("shop","createdAt");
CREATE INDEX "ReelExperiment_createdAt_idx" ON "ReelExperiment"("createdAt");
