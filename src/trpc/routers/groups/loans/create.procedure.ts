import { ActivityType } from '@/generated/prisma/client'
import { logActivity } from '@/lib/api'
import { prisma } from '@/lib/prisma'
import { randomId } from '@/lib/random'
import { groupProcedure } from '@/trpc/init'
import { z } from 'zod'
import { assertLoanGroup, badRequest, loanFieldsSchema } from './shared'

export const createLoanProcedure = groupProcedure
  .input(
    loanFieldsSchema.extend({
      groupId: z.string().min(1),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ input }) => {
    const { groupId, lenderId, borrowerId, amount, title } = input
    if (lenderId === borrowerId) {
      throw badRequest('Lender and borrower must be different.')
    }
    await assertLoanGroup(groupId, [lenderId, borrowerId])

    const loan = await prisma.expense.create({
      data: {
        id: randomId(),
        groupId,
        loanKind: 'LOAN',
        title,
        expenseDate: input.date,
        amount,
        notes: input.notes,
        paidById: lenderId,
        splitMode: 'BY_AMOUNT',
        paidFor: {
          createMany: {
            data: [{ participantId: borrowerId, shares: amount }],
          },
        },
      },
      select: { id: true },
    })
    // No expenseId: the activity must not link to the expense form.
    await logActivity(groupId, ActivityType.CREATE_EXPENSE, {
      participantId: input.participantId,
      data: title,
    })
    return { loanId: loan.id }
  })
