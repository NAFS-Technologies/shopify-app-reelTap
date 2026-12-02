CREATE TABLE "ReelUpload" ("id" TEXT NOT NULL PRIMARY KEY,"shop" TEXT NOT NULL,"resourceUrl" TEXT NOT NULL,"state" TEXT NOT NULL DEFAULT 'pending',"fileId" TEXT,"expiresAt" DATETIME NOT NULL);
CREATE INDEX "ReelUpload_shop_idx" ON "ReelUpload"("shop");
CREATE INDEX "ReelUpload_expiresAt_idx" ON "ReelUpload"("expiresAt");
CREATE TABLE "ReelSyncState" ("shop" TEXT NOT NULL PRIMARY KEY,"cursor" TEXT,"lastRun" DATETIME,"nextRun" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,"lockedUntil" DATETIME,"status" TEXT NOT NULL DEFAULT 'pending');
