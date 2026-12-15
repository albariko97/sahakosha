import { getLoanDebts, summarizeLoans } from '@/lib/loans'
import { prisma } from '@/lib/prisma'
import { groupProcedure } from '@/trpc/init'

export const listLoansProcedure = groupProcedure.query(
  async ({ input: { groupId } }) => {
    const rows = await prisma.expense.findMany({
      where: { groupId, loanKind: 'LOAN' },
      select: {
        id: true,
        title: true,
        amount: true,
        expenseDate: true,
        notes: true,
        paidById: true,
        paidFor: { select: { participantId: true } },
        repayments: {
          select: { id: true, amount: true, expenseDate: true },
          orderBy: [{ expenseDate: 'asc' }, { createdAt: 'asc' }],
        },
      },
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
    })

    const loans = summarizeLoans(
      rows.map(({ paidById, paidFor, expenseDate, ...row }) => ({
        ...row,
        date: expenseDate,
        lenderId: paidById,
        borrowerId: paidFor[0]?.participantId ?? '',
      })),
    )

    return { loans, debts: getLoanDebts(loans) }
  },
)
