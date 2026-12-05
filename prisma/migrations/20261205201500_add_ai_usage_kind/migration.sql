-- AlterTable
ALTER TABLE "AiUsage" DROP CONSTRAINT "AiUsage_pkey",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'explain',
ADD CONSTRAINT "AiUsage_pkey" PRIMARY KEY ("id");

-- CreateIndex
CREATE UNIQUE INDEX "AiUsage_userId_date_kind_key" ON "AiUsage"("userId", "date", "kind");