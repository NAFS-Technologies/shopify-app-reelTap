CREATE TABLE "ReelUsage" ("shop" TEXT NOT NULL,"month" TEXT NOT NULL,"kind" TEXT NOT NULL,"count" INTEGER NOT NULL DEFAULT 0,PRIMARY KEY("shop","month","kind"));
CREATE INDEX "ReelUsage_month_idx" ON "ReelUsage"("month");
