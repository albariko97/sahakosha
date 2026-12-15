import { ActivityType } from '@/generated/prisma/client'
import { logActivity } from '@/lib/api'
import { prisma } from '@/lib/prisma'
import { groupProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

export const deleteRepaymentProcedure = groupProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      repaymentId: z.string().min(1),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ input: { groupId, repaymentId, participantId } }) => {
    const repayment = await prisma.expense.findFirst({
      where: { id: repaymentId, groupId, loanKind: 'REPAYMENT' },
      select: { title: true },
    })
    if (!repayment) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Payment not found.' })
    }
    await prisma.expense.delete({ where: { id: repaymentId } })
    await logActivity(groupId, ActivityType.DELETE_EXPENSE, {
      participantId,
      data: repayment.title,
    })
    return { ok: true }
  })
