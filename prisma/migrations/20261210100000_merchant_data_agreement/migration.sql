CREATE TABLE "ReelDataAgreement" (
    "shop" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "acceptedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("shop", "version")
);
