ALTER TABLE "ReelSyncState" ADD COLUMN "indexUntil" DATETIME;
ALTER TABLE "ReelSyncState" ADD COLUMN "indexWatermark" DATETIME;
ALTER TABLE "ReelSyncState" ADD COLUMN "indexLease" DATETIME;
