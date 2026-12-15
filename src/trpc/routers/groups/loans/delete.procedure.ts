import { ActivityType } from '@/generated/prisma/client'
import { logActivity } from '@/lib/api'
import { prisma } from '@/lib/prisma'
import { groupProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

/** Deletes a loan together with its repayments (cascade). */
export const deleteLoanProcedure = groupProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      loanId: z.string().min(1),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ input: { groupId, loanId, participantId } }) => {
    const loan = await prisma.expense.findFirst({
      where: { id: loanId, groupId, loanKind: 'LOAN' },
      select: { title: true },
    })
    if (!loan) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Loan not found.' })
    }
    await prisma.expense.delete({ where: { id: loanId } })
    await logActivity(groupId, ActivityType.DELETE_EXPENSE, {
      participantId,
      data: loan.title,
    })
    return { ok: true }
  })
