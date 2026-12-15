import { Prisma } from '@/generated/prisma/client'
import { TRPCError } from '@trpc/server'

/**
 * Locks a loan row for the rest of the transaction and returns it with what has
 * been repaid, so two concurrent changes cannot both pass the balance check.
 */
export async function lockLoan(
  tx: Prisma.TransactionClient,
  groupId: string,
  loanId: string,
) {
  await tx.$queryRaw`SELECT "id" FROM "Expense" WHERE "id" = ${loanId} FOR UPDATE`
  const loan = await tx.expense.findFirst({
    where: { id: loanId, groupId, loanKind: 'LOAN' },
    select: {
      id: true,
      title: true,
      amount: true,
      expenseDate: true,
      paidById: true,
      paidFor: { select: { participantId: true } },
      repayments: { select: { amount: true } },
    },
  })
  if (!loan) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found.' })
  }
  return {
    ...loan,
    borrowerId: loan.paidFor[0]?.participantId ?? '',
    repaid: loan.repayments.reduce((sum, r) => sum + r.amount, 0),
  }
}
