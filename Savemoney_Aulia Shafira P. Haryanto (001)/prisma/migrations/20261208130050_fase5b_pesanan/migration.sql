-- CreateTable
CREATE TABLE "BusinessOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "customerId" TEXT,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT,
    "pickupAt" DATETIME NOT NULL,
    "deliveryType" TEXT NOT NULL DEFAULT 'pickup',
    "subtotal" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "costTotal" INTEGER NOT NULL DEFAULT 0,
    "dpAmount" INTEGER NOT NULL DEFAULT 0,
    "dpMethod" TEXT NOT NULL DEFAULT 'cash',
    "status" TEXT NOT NULL DEFAULT 'baru',
    "saleId" TEXT,
    "completedAt" DATETIME,
    "cancelledAt" DATETIME,
    "cancelReason" TEXT,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BusinessOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BusinessOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "BusinessCustomer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "BusinessOrder_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "BusinessSale" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BusinessOrderItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderId" TEXT NOT NULL,
    "productId" TEXT,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'pcs',
    "qty" INTEGER NOT NULL DEFAULT 1,
    "price" INTEGER NOT NULL,
    "cost" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL,
    CONSTRAINT "BusinessOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "BusinessOrder" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BusinessOrderItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "BusinessProduct" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "BusinessOrder_saleId_key" ON "BusinessOrder"("saleId");

-- CreateIndex
CREATE INDEX "BusinessOrder_userId_pickupAt_idx" ON "BusinessOrder"("userId", "pickupAt");

-- CreateIndex
CREATE INDEX "BusinessOrder_userId_status_idx" ON "BusinessOrder"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessOrder_userId_code_key" ON "BusinessOrder"("userId", "code");

-- CreateIndex
CREATE INDEX "BusinessOrderItem_orderId_idx" ON "BusinessOrderItem"("orderId");

-- CreateIndex
CREATE INDEX "BusinessOrderItem_productId_idx" ON "BusinessOrderItem"("productId");
