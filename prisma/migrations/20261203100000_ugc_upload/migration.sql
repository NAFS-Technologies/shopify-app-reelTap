ALTER TABLE "ReelIntake" ADD COLUMN "allowUploads" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ReelIntake" ADD COLUMN "uploadCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ReelSubmission" ADD COLUMN "intakeId" TEXT;
ALTER TABLE "ReelSubmission" ADD COLUMN "uploadTicket" TEXT;
ALTER TABLE "ReelSubmission" ADD COLUMN "fileId" TEXT;
