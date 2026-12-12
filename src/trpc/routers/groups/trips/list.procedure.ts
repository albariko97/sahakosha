import { prisma } from '@/lib/prisma'
import { groupProcedure } from '@/trpc/init'

/** Trips of a household group, newest first, with the amount each merge added. */
export const listTripsProcedure = groupProcedure.query(
  async ({ input: { groupId } }) => {
    const trips = await prisma.group.findMany({
      where: { parentGroupId: groupId, kind: 'TRIP', deleteAt: null },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        createdAt: true,
        mergedAt: true,
        mergeEntries: { select: { amount: true } },
      },
    })
    return {
      trips: trips.map(({ mergeEntries, ...trip }) => ({
        ...trip,
        mergedAmount: mergeEntries.reduce((sum, e) => sum + e.amount, 0),
      })),
    }
  },
)
