import { prisma } from '@/lib/prisma'
import { randomId } from '@/lib/random'
import { getDueDates } from '@/lib/savings'
import { todayKey } from './shared'

/**
 * Creates the pending movements that recurring contributions owe. Runs when the
 * savings are read, like recurring expenses do.
 */
export async function generateDueMovements(groupId: string) {
  const today = todayKey()
  const due = await prisma.recurringContribution.findMany({
    where: {
      active: true,
      nextDate: { lte: new Date(`${today}T00:00:00.000Z`) },
      fund: { groupId, archivedAt: null },
    },
  })

  for (const contribution of due) {
    const { dates, nextDate } = getDueDates(contribution, today)
    if (dates.length === 0) continue
    await prisma.$transaction(async (tx) => {
      // Moving the cursor first claims these dates: a concurrent reader finds
      // it already moved and creates nothing.
      const claimed = await tx.recurringContribution.updateMany({
        where: { id: contribution.id, nextDate: contribution.nextDate },
        data: { nextDate },
      })
      if (claimed.count !== 1) return
      await tx.fundMovement.createMany({
        data: dates.map((date) => ({
          id: randomId(),
          fundId: contribution.fundId,
          participantId: contribution.participantId,
          kind: 'CONTRIBUTION' as const,
          amount: contribution.amount,
          date,
          scheduledDate: date,
          status: 'PENDING' as const,
          source: 'RECURRING' as const,
          recurringContributionId: contribution.id,
        })),
        skipDuplicates: true,
      })
    })
  }
}
