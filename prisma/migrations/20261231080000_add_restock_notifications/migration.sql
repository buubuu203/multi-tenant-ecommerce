-- CreateTable
CREATE TABLE "restock_notifications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "productVariantId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "notified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restock_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "restock_notifications_tenantId_productVariantId_phone_key" ON "restock_notifications"("tenantId", "productVariantId", "phone");

-- CreateIndex
CREATE INDEX "restock_notifications_tenantId_idx" ON "restock_notifications"("tenantId");

-- AddForeignKey
ALTER TABLE "restock_notifications" ADD CONSTRAINT "restock_notifications_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restock_notifications" ADD CONSTRAINT "restock_notifications_productVariantId_fkey" FOREIGN KEY ("productVariantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
