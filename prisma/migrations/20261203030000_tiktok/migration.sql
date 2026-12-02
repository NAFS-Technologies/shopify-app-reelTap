CREATE TABLE "ReelOAuthState" ("id" TEXT NOT NULL PRIMARY KEY,"shop" TEXT NOT NULL,"expiresAt" DATETIME NOT NULL);
CREATE INDEX "ReelOAuthState_shop_idx" ON "ReelOAuthState"("shop");
CREATE INDEX "ReelOAuthState_expiresAt_idx" ON "ReelOAuthState"("expiresAt");
CREATE TABLE "ReelTikTok" ("shop" TEXT NOT NULL PRIMARY KEY,"account" TEXT NOT NULL,"access" TEXT NOT NULL,"refresh" TEXT NOT NULL,"expiresAt" DATETIME NOT NULL,"refreshExpiresAt" DATETIME NOT NULL,"refreshingUntil" DATETIME,"confirmed" BOOLEAN NOT NULL DEFAULT false,"lastSync" DATETIME);
