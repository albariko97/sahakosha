-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "mergedFromGroupId" TEXT;

-- AlterTable
ALTER TABLE "Participant" ADD COLUMN     "householdParticipantId" TEXT;

-- AddForeignKey
ALTER TABLE "Participant" ADD CONSTRAINT "Participant_householdParticipantId_fkey" FOREIGN KEY ("householdParticipantId") REFERENCES "Participant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_mergedFromGroupId_fkey" FOREIGN KEY ("mergedFromGroupId") REFERENCES "Group"("id") ON DELETE SET NULL ON UPDATE CASCADE;

