-- CreateTable
CREATE TABLE "HppRecipe" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "batchUnits" INTEGER NOT NULL DEFAULT 1,
    "packagingCost" INTEGER NOT NULL DEFAULT 0,
    "laborCost" INTEGER NOT NULL DEFAULT 0,
    "otherCost" INTEGER NOT NULL DEFAULT 0,
    "hppPerUnit" INTEGER NOT NULL DEFAULT 0,
    "appliedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "HppRecipe_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "HppRecipe_productId_fkey" FOREIGN KEY ("productId") REFERENCES "BusinessProduct" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HppIngredient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recipeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "packPrice" INTEGER NOT NULL DEFAULT 0,
    "packQty" REAL NOT NULL DEFAULT 1,
    "packUnit" TEXT NOT NULL DEFAULT 'gram',
    "qtyUsed" REAL NOT NULL DEFAULT 0,
    "useUnit" TEXT NOT NULL DEFAULT 'gram',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "HppIngredient_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "HppRecipe" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "HppRecipe_productId_key" ON "HppRecipe"("productId");

-- CreateIndex
CREATE INDEX "HppRecipe_userId_idx" ON "HppRecipe"("userId");

-- CreateIndex
CREATE INDEX "HppIngredient_recipeId_sortOrder_idx" ON "HppIngredient"("recipeId", "sortOrder");
