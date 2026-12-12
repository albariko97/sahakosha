import { ActivityType } from '@/generated/prisma/client'
import { logActivity, randomId } from '@/lib/api'
import { MONTH_KEY_PATTERN } from '@/lib/budget'
import { prisma } from '@/lib/prisma'
import { groupProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

// Same ceiling as an expense amount in practice; keeps sums inside an Int.
const MAX_BUDGET_AMOUNT = 1_000_000_000

/**
 * Sets the monthly budget of a category from a month onwards. Earlier months
 * keep the amount they had, so past closings do not change. An amount of 0
 * removes the budget from that month on.
 */
export const setBudgetProcedure = groupProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      categoryId: z.number().int().min(0),
      month: z.string().regex(MONTH_KEY_PATTERN),
      amount: z.number().int().min(0).max(MAX_BUDGET_AMOUNT),
      participantId: z.string().optional(),
    }),
  )
  .mutation(
    async ({
      input: { groupId, categoryId, month, amount, participantId },
    }) => {
      const category = await prisma.category.findUnique({
        where: { id: categoryId },
        select: { id: true },
      })
      if (!category) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Unknown category.' })
      }

      await prisma.categoryBudget.upsert({
        where: {
          groupId_categoryId_effectiveFrom: {
            groupId,
            categoryId,
            effectiveFrom: month,
          },
        },
        create: {
          id: randomId(),
          groupId,
          categoryId,
          effectiveFrom: month,
          amount,
        },
        update: { amount },
      })
      await logActivity(groupId, ActivityType.UPDATE_GROUP, { participantId })

      return { ok: true }
    },
  )
