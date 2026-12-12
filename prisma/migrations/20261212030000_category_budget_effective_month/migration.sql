-- DropIndex
DROP INDEX "CategoryBudget_groupId_categoryId_key";

-- AlterTable
ALTER TABLE "CategoryBudget" ADD COLUMN     "effectiveFrom" TEXT NOT NULL DEFAULT '1970-01';
-- Nothing wrote to this table before this migration; the default only keeps the
-- ALTER safe on a database that somehow has rows, and is dropped right after.
ALTER TABLE "CategoryBudget" ALTER COLUMN "effectiveFrom" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "CategoryBudget_groupId_effectiveFrom_idx" ON "CategoryBudget"("groupId", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "CategoryBudget_groupId_categoryId_effectiveFrom_key" ON "CategoryBudget"("groupId", "categoryId", "effectiveFrom");

