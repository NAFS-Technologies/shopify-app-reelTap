CREATE TABLE "ReelWeeklyReport" ("shop" TEXT NOT NULL,"week" TEXT NOT NULL,"startAt" DATETIME NOT NULL,"summary" TEXT NOT NULL,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY ("shop","week"));
CREATE INDEX "ReelWeeklyReport_startAt_idx" ON "ReelWeeklyReport"("startAt");
CREATE TABLE "ReelCommissionSnapshot" ("shop" TEXT NOT NULL,"week" TEXT NOT NULL,"startAt" DATETIME NOT NULL,"summary" TEXT NOT NULL,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY ("shop","week"));
CREATE INDEX "ReelCommissionSnapshot_startAt_idx" ON "ReelCommissionSnapshot"("startAt");
