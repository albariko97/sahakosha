-- CreateEnum
CREATE TYPE "LoanKind" AS ENUM ('LOAN', 'REPAYMENT');

-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "loanId" TEXT,
ADD COLUMN     "loanKind" "LoanKind";

-- CreateIndex
CREATE INDEX "Expense_loanId_idx" ON "Expense"("loanId");

-- CreateIndex
CREATE INDEX "Expense_groupId_loanKind_idx" ON "Expense"("groupId", "loanKind");

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Expense"("id") ON DELETE CASCADE ON UPDATE CASCADE;
