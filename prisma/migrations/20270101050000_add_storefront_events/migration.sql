-- CreateEnum
CREATE TYPE "StorefrontEventName" AS ENUM ('storefront_visited', 'product_viewed', 'add_to_cart', 'checkout_started', 'order_placed');

-- CreateTable
CREATE TABLE "storefront_events" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "eventName" "StorefrontEventName" NOT NULL,
    "visitorId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "productId" TEXT,
    "productVariantId" TEXT,
    "orderId" TEXT,
    "quantity" INTEGER,
    "surface" TEXT,
    "source" TEXT,
    "medium" TEXT,
    "campaign" TEXT,
    "deviceType" TEXT NOT NULL,
    "isInternal" BOOLEAN NOT NULL DEFAULT false,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "storefront_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "storefront_events_tenantId_eventName_occurredAt_idx" ON "storefront_events"("tenantId", "eventName", "occurredAt");

-- CreateIndex
CREATE INDEX "storefront_events_tenantId_visitorId_occurredAt_idx" ON "storefront_events"("tenantId", "visitorId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "storefront_events_tenantId_eventName_orderId_key" ON "storefront_events"("tenantId", "eventName", "orderId");

-- AddForeignKey
ALTER TABLE "storefront_events" ADD CONSTRAINT "storefront_events_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
