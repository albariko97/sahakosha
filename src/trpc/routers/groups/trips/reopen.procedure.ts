import { ActivityType } from '@/generated/prisma/client'
import { logActivity } from '@/lib/api'
import { prisma } from '@/lib/prisma'
import { groupProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

/** Undoes a merge: removes the household entries and makes the trip editable. */
export const reopenTripProcedure = groupProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ input: { groupId, participantId } }) => {
    const trip = await prisma.group.findUnique({
      where: { id: groupId },
      select: { id: true, kind: true, mergedAt: true, parentGroupId: true },
    })
    if (!trip || trip.kind !== 'TRIP' || !trip.mergedAt) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'This trip is not merged.',
      })
    }

    await prisma.$transaction([
      prisma.expense.deleteMany({ where: { mergedFromGroupId: trip.id } }),
      prisma.group.update({ where: { id: trip.id }, data: { mergedAt: null } }),
    ])

    await logActivity(trip.id, ActivityType.UPDATE_GROUP, { participantId })
    if (trip.parentGroupId) {
      await logActivity(trip.parentGroupId, ActivityType.UPDATE_GROUP, {
        participantId,
      })
    }
    return { ok: true }
  })
