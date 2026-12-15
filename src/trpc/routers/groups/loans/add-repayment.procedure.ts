import { ActivityType } from '@/generated/prisma/client'
import { logActivity } from '@/lib/api'
import { prisma } from '@/lib/prisma'
import { randomId } from '@/lib/random'
import { groupProcedure } from '@/trpc/init'
import { z } from 'zod'
import { lockLoan } from './lock'
import { badRequest, loanAmountSchema } from './shared'

export const addRepaymentProcedure = groupProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      loanId: z.string().min(1),
      amount: loanAmountSchema,
      date: z.coerce.date(),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ input }) => {
    const { groupId, loanId, amount } = input
    const title = await prisma.$transaction(async (tx) => {
      const loan = await lockLoan(tx, groupId, loanId)
      if (amount > loan.amount - loan.repaid) {
        throw badRequest('AMOUNT_ABOVE_REMAINING')
      }
      await tx.expense.create({
        data: {
          id: randomId(),
          groupId,
          loanKind: 'REPAYMENT',
          loanId,
          isReimbursement: true,
          title: loan.title,
          expenseDate: input.date,
          amount,
          paidById: loan.borrowerId,
          splitMode: 'BY_AMOUNT',
          paidFor: {
            createMany: {
              data: [{ participantId: loan.paidById, shares: amount }],
            },
          },
        },
      })
      return loan.title
    })
    await logActivity(groupId, ActivityType.CREATE_EXPENSE, {
      participantId: input.participantId,
      data: title,
    })
    return { ok: true }
  })
