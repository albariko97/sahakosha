-- CreateEnum
CREATE TYPE "MovementStatus" AS ENUM ('PENDING', 'CONFIRMED');

-- DropForeignKey
ALTER TABLE "FundMovement" DROP CONSTRAINT "FundMovement_participantId_fkey";

-- DropForeignKey
ALTER TABLE "FundValuation" DROP CONSTRAINT "FundValuation_recordedById_fkey";

-- DropForeignKey
ALTER TABLE "RecurringContribution" DROP CONSTRAINT "RecurringContribution_participantId_fkey";

-- DropIndex
DROP INDEX "FundMovement_recurringContributionId_date_key";

-- AlterTable
ALTER TABLE "FundMovement" ADD COLUMN     "scheduledDate" DATE,
ADD COLUMN     "status" "MovementStatus" NOT NULL DEFAULT 'CONFIRMED';

-- AlterTable
ALTER TABLE "RecurringContribution" ADD COLUMN     "startDate" DATE NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "FundMovement_recurringContributionId_scheduledDate_key" ON "FundMovement"("recurringContributionId", "scheduledDate");

-- AddForeignKey
ALTER TABLE "RecurringContribution" ADD CONSTRAINT "RecurringContribution_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundMovement" ADD CONSTRAINT "FundMovement_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundValuation" ADD CONSTRAINT "FundValuation_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Participant"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

