-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "gstRate" DOUBLE PRECISION,
ADD COLUMN     "hsnCode" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "chargesGstPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "gstPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "interState" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "taxablePaise" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "gstPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "gstRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "hsnCode" TEXT,
ADD COLUMN     "taxablePaise" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "gstRate" DOUBLE PRECISION,
ADD COLUMN     "hsnCode" TEXT,
ADD COLUMN     "priceAfterSale" INTEGER,
ADD COLUMN     "priceIncludesGst" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "saleEndsAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Product_saleEndsAt_idx" ON "Product"("saleEndsAt");
