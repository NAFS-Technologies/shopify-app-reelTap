ALTER TABLE "ReelSale" ADD COLUMN "productId" TEXT;
CREATE INDEX "ReelSale_shop_productId_createdAt_idx" ON "ReelSale"("shop","productId","createdAt");
