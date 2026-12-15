import { ActivityType } from '@/generated/prisma/client'
import { logActivity } from '@/lib/api'
import { prisma } from '@/lib/prisma'
import { groupProcedure } from '@/trpc/init'
import { z } from 'zod'
import { lockLoan } from './lock'
import { assertLoanGroup, badRequest, loanFieldsSchema } from './shared'

export const updateLoanProcedure = groupProcedure
  .input(
    loanFieldsSchema.extend({
      groupId: z.string().min(1),
      loanId: z.string().min(1),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ input }) => {
    const { groupId, loanId, lenderId, borrowerId, amount, title } = input
    if (lenderId === borrowerId) {
      throw badRequest('Lender and borrower must be different.')
    }
    await assertLoanGroup(groupId, [lenderId, borrowerId])

    await prisma.$transaction(async (tx) => {
      const loan = await lockLoan(tx, groupId, loanId)
      if (amount < loan.repaid) throw badRequest('AMOUNT_BELOW_REPAID')
      if (
        loan.repayments.length > 0 &&
        (lenderId !== loan.paidById || borrowerId !== loan.borrowerId)
      ) {
        throw badRequest('PEOPLE_LOCKED')
      }

      await tx.expense.update({
        where: { id: loanId },
        data: {
          title,
          expenseDate: input.date,
          amount,
          notes: input.notes ?? null,
          paidById: lenderId,
          paidFor: {
            deleteMany: {},
            createMany: {
              data: [{ participantId: borrowerId, shares: amount }],
            },
          },
        },
      })
    })
    await logActivity(groupId, ActivityType.UPDATE_EXPENSE, {
      participantId: input.participantId,
      data: title,
    })
    return { ok: true }
  })
