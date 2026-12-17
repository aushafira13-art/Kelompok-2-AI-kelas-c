-- AlterTable
ALTER TABLE "AdminAction" ADD COLUMN "targetLabel" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "referenceCode" TEXT NOT NULL,
    "uniqueCode" INTEGER NOT NULL,
    "amountRupiah" INTEGER NOT NULL,
    "planPriceRupiah" INTEGER NOT NULL DEFAULT 0,
    "planDurationDays" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "qrisPayload" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "paidAt" DATETIME,
    "approvedBy" TEXT,
    "grantedAt" DATETIME,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Payment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Payment" ("amountRupiah", "approvedBy", "createdAt", "expiresAt", "grantedAt", "id", "note", "paidAt", "planId", "qrisPayload", "referenceCode", "status", "uniqueCode", "updatedAt", "userId") SELECT "amountRupiah", "approvedBy", "createdAt", "expiresAt", "grantedAt", "id", "note", "paidAt", "planId", "qrisPayload", "referenceCode", "status", "uniqueCode", "updatedAt", "userId" FROM "Payment";
DROP TABLE "Payment";
ALTER TABLE "new_Payment" RENAME TO "Payment";
CREATE UNIQUE INDEX "Payment_referenceCode_key" ON "Payment"("referenceCode");
CREATE INDEX "Payment_userId_status_idx" ON "Payment"("userId", "status");
CREATE INDEX "Payment_status_amountRupiah_idx" ON "Payment"("status", "amountRupiah");
CREATE INDEX "Payment_status_expiresAt_idx" ON "Payment"("status", "expiresAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- Backfill snapshot untuk tagihan yang sudah ada dari paketnya.
UPDATE "Payment" SET
    "planPriceRupiah" = COALESCE((SELECT "priceRupiah" FROM "Plan" WHERE "Plan"."id" = "Payment"."planId"), 0),
    "planDurationDays" = COALESCE((SELECT "durationDays" FROM "Plan" WHERE "Plan"."id" = "Payment"."planId"), 0);
