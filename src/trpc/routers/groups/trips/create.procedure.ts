import {
  getGroupPasswordHash,
  issueGroupSessionCookie,
} from '@/lib/group-access'
import { prisma } from '@/lib/prisma'
import { randomId } from '@/lib/random'
import { groupProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

/**
 * Creates a trip group inside a household group. Trips are for household
 * members only: each trip participant is a copy of a household participant and
 * remembers which one, so the merge never has to guess from names.
 */
export const createTripProcedure = groupProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      name: z.string().trim().min(2).max(50),
      currency: z.string().max(5).optional(),
      currencyCode: z.string().max(10).optional(),
      participantIds: z.array(z.string().min(1)).min(1).max(50),
    }),
  )
  .mutation(
    async ({
      ctx,
      input: { groupId, name, currency, currencyCode, participantIds },
    }) => {
      const household = await prisma.group.findUnique({
        where: { id: groupId },
        include: { participants: true },
      })
      if (!household || household.kind !== 'STANDARD' || household.deleteAt) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Trips can only be created inside a regular group.',
        })
      }

      const chosen = household.participants.filter((p) =>
        participantIds.includes(p.id),
      )
      if (chosen.length !== new Set(participantIds).size) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Unknown household participant.',
        })
      }

      // A trip is as private as its household: same password.
      const passwordHash = await getGroupPasswordHash(groupId)
      const sameCurrencyAsHousehold = currency === undefined
      const trip = await prisma.group.create({
        data: {
          id: randomId(),
          name,
          kind: 'TRIP',
          parentGroupId: groupId,
          passwordHash,
          currency: sameCurrencyAsHousehold ? household.currency : currency,
          currencyCode: sameCurrencyAsHousehold
            ? household.currencyCode
            : (currencyCode ?? null),
          participants: {
            createMany: {
              data: chosen.map((p) => ({
                id: randomId(),
                name: p.name,
                householdParticipantId: p.id,
              })),
            },
          },
        },
        select: { id: true },
      })

      if (passwordHash) {
        ctx.setCookie(issueGroupSessionCookie(trip.id, passwordHash))
      }
      return { tripId: trip.id }
    },
  )
