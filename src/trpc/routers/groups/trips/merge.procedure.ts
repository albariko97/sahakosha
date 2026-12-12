import { ActivityType } from '@/generated/prisma/client'
import { logActivity } from '@/lib/api'
import { canAccessGroup } from '@/lib/group-access'
import { prisma } from '@/lib/prisma'
import { randomId } from '@/lib/random'
import { groupProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { buildTripMergePlan } from './plan'

/**
 * Closes a trip: archives it and adds one net-balance entry to the household
 * group. The entry is recorded as a reimbursement (a transfer between two
 * members), so it moves the household balances by exactly the trip's net
 * result but never counts as spending in Stats or Budget.
 */
export const mergeTripProcedure = groupProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      rate: z.number().positive().finite().optional(),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ ctx, input: { groupId, rate, participantId } }) => {
    const plan = await buildTripMergePlan(groupId, rate)
    const { trip, household } = plan

    if (trip.mergedAt) {
      throw new TRPCError({ code: 'CONFLICT', message: 'TRIP_MERGED' })
    }
    if (!(await canAccessGroup(household.id, ctx.readCookie))) {
      throw new TRPCError({ code: 'UNAUTHORIZED', message: 'GROUP_LOCKED' })
    }

    const now = new Date()
    const today = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    )

    await prisma.$transaction(async (tx) => {
      // Claims the trip; a concurrent merge finds it already archived.
      const claimed = await tx.group.updateMany({
        where: { id: trip.id, kind: 'TRIP', mergedAt: null },
        data: { mergedAt: now },
      })
      if (claimed.count !== 1) {
        throw new TRPCError({ code: 'CONFLICT', message: 'TRIP_MERGED' })
      }

      for (const entry of plan.entries) {
        await tx.expense.create({
          data: {
            id: randomId(),
            groupId: household.id,
            expenseDate: today,
            title: trip.name,
            categoryId: 0,
            amount: entry.amount,
            originalAmount: entry.originalAmount,
            originalCurrency: entry.originalAmount
              ? plan.tripCurrencyCode
              : null,
            conversionRate: entry.conversionRate,
            paidById: entry.paidBy,
            splitMode: 'BY_AMOUNT',
            isReimbursement: true,
            mergedFromGroupId: trip.id,
            paidFor: {
              createMany: {
                data: [{ participantId: entry.paidFor, shares: entry.amount }],
              },
            },
          },
        })
      }
    })

    await logActivity(trip.id, ActivityType.UPDATE_GROUP, { participantId })
    await logActivity(household.id, ActivityType.UPDATE_GROUP, {
      participantId,
    })
    return { householdId: household.id, entries: plan.entries.length }
  })
