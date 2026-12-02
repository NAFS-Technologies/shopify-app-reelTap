CREATE TABLE "ReelIntake" ("id" TEXT NOT NULL PRIMARY KEY,"shop" TEXT NOT NULL,"expiresAt" DATETIME NOT NULL,"revoked" BOOLEAN NOT NULL DEFAULT false,"count" INTEGER NOT NULL DEFAULT 0);
CREATE INDEX "ReelIntake_shop_idx" ON "ReelIntake"("shop");
CREATE INDEX "ReelIntake_expiresAt_idx" ON "ReelIntake"("expiresAt");
CREATE TABLE "ReelSubmission" ("id" TEXT NOT NULL PRIMARY KEY,"shop" TEXT NOT NULL,"permalink" TEXT NOT NULL,"creator" TEXT NOT NULL,"rights" BOOLEAN NOT NULL,"status" TEXT NOT NULL DEFAULT 'pending',"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX "ReelSubmission_shop_permalink_key" ON "ReelSubmission"("shop","permalink");
CREATE INDEX "ReelSubmission_shop_createdAt_idx" ON "ReelSubmission"("shop","createdAt");
