-- CreateEnum
CREATE TYPE "GroupKind" AS ENUM ('STANDARD', 'TRIP');

-- CreateEnum
CREATE TYPE "MovementKind" AS ENUM ('CONTRIBUTION', 'WITHDRAWAL');

-- CreateEnum
CREATE TYPE "MovementSource" AS ENUM ('MANUAL', 'RECURRING');

-- AlterTable
ALTER TABLE "Group" ADD COLUMN     "kind" "GroupKind" NOT NULL DEFAULT 'STANDARD',
ADD COLUMN     "mergedAt" TIMESTAMP(3),
ADD COLUMN     "parentGroupId" TEXT,
ADD COLUMN     "passwordHash" TEXT;

-- CreateTable
CREATE TABLE "CategoryBudget" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,

    CONSTRAINT "CategoryBudget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavingsFund" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "SavingsFund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecurringContribution" (
    "id" TEXT NOT NULL,
    "fundId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "frequency" "RecurrenceRule" NOT NULL,
    "anchorDay" INTEGER,
    "nextDate" DATE NOT NULL,
    "endDate" DATE,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "RecurringContribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FundMovement" (
    "id" TEXT NOT NULL,
    "fundId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "kind" "MovementKind" NOT NULL,
    "amount" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "source" "MovementSource" NOT NULL DEFAULT 'MANUAL',
    "recurringContributionId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FundMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FundValuation" (
    "id" TEXT NOT NULL,
    "fundId" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "valuedAt" DATE NOT NULL,
    "recordedById" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FundValuation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CategoryBudget_groupId_categoryId_key" ON "CategoryBudget"("groupId", "categoryId");

-- CreateIndex
CREATE INDEX "SavingsFund_groupId_idx" ON "SavingsFund"("groupId");

-- CreateIndex
CREATE INDEX "RecurringContribution_fundId_idx" ON "RecurringContribution"("fundId");

-- CreateIndex
CREATE INDEX "RecurringContribution_active_nextDate_idx" ON "RecurringContribution"("active", "nextDate");

-- CreateIndex
CREATE INDEX "FundMovement_fundId_date_idx" ON "FundMovement"("fundId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "FundMovement_recurringContributionId_date_key" ON "FundMovement"("recurringContributionId", "date");

-- CreateIndex
CREATE INDEX "FundValuation_fundId_valuedAt_idx" ON "FundValuation"("fundId", "valuedAt");

-- CreateIndex
CREATE INDEX "Group_parentGroupId_idx" ON "Group"("parentGroupId");

-- AddForeignKey
ALTER TABLE "Group" ADD CONSTRAINT "Group_parentGroupId_fkey" FOREIGN KEY ("parentGroupId") REFERENCES "Group"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryBudget" ADD CONSTRAINT "CategoryBudget_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryBudget" ADD CONSTRAINT "CategoryBudget_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavingsFund" ADD CONSTRAINT "SavingsFund_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringContribution" ADD CONSTRAINT "RecurringContribution_fundId_fkey" FOREIGN KEY ("fundId") REFERENCES "SavingsFund"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringContribution" ADD CONSTRAINT "RecurringContribution_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundMovement" ADD CONSTRAINT "FundMovement_fundId_fkey" FOREIGN KEY ("fundId") REFERENCES "SavingsFund"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundMovement" ADD CONSTRAINT "FundMovement_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundMovement" ADD CONSTRAINT "FundMovement_recurringContributionId_fkey" FOREIGN KEY ("recurringContributionId") REFERENCES "RecurringContribution"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundValuation" ADD CONSTRAINT "FundValuation_fundId_fkey" FOREIGN KEY ("fundId") REFERENCES "SavingsFund"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundValuation" ADD CONSTRAINT "FundValuation_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Participant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
