import { getCategories, getGroupExpenses } from '@/lib/api'
import { getMonthlyBudgetClosing, MONTH_KEY_PATTERN } from '@/lib/budget'
import { prisma } from '@/lib/prisma'
import { groupProcedure } from '@/trpc/init'
import { z } from 'zod'

/**
 * The monthly closing of a group: what was spent in each category during the
 * month, against the budget in force that month. Computed on every request
 * from the expenses and the budget history, so nobody has to close a month by
 * hand.
 */
export const budgetClosingProcedure = groupProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      month: z.string().regex(MONTH_KEY_PATTERN),
    }),
  )
  .query(async ({ input: { groupId, month } }) => {
    const [expenses, rows, categories] = await Promise.all([
      getGroupExpenses(groupId),
      prisma.categoryBudget.findMany({
        where: { groupId, effectiveFrom: { lte: month } },
        select: { categoryId: true, effectiveFrom: true, amount: true },
      }),
      getCategories(),
    ])

    return {
      closing: getMonthlyBudgetClosing(expenses, rows, month, categories),
    }
  })
