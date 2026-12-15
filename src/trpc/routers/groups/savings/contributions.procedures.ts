import { prisma } from '@/lib/prisma'
import { randomId } from '@/lib/random'
import { usesAnchorDay } from '@/lib/recurrence'
import { dayKey, skipToDate } from '@/lib/savings'
import { groupProcedure } from '@/trpc/init'
import { z } from 'zod'
import {
  amountSchema,
  assertSavingsGroup,
  badRequest,
  dateSchema,
  findFund,
  fundInput,
  groupInput,
  notFound,
  todayKey,
} from './shared'

const fields = {
  participantId: z.string().min(1),
  amount: amountSchema,
  frequency: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY']),
  endDate: dateSchema.nullish(),
}

const contributionInput = groupInput.extend({
  contributionId: z.string().min(1),
})

async function findContribution(groupId: string, id: string) {
  const contribution = await prisma.recurringContribution.findFirst({
    where: { id, fund: { groupId } },
    include: { fund: true },
  })
  if (!contribution) throw notFound()
  return contribution
}

const anchorFor = (
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY',
  date: Date,
) => (usesAnchorDay(frequency) ? date.getUTCDate() : null)

export const createContributionProcedure = groupProcedure
  .input(fundInput.extend({ ...fields, startDate: dateSchema }))
  .mutation(async ({ input }) => {
    const { groupId, fundId, participantId, startDate, endDate } = input
    await assertSavingsGroup(groupId, [participantId])
    await findFund(groupId, fundId, { writable: true })

    const oldest = new Date()
    oldest.setUTCFullYear(oldest.getUTCFullYear() - 2)
    if (dayKey(startDate) < dayKey(oldest)) throw badRequest('START_TOO_OLD')
    if (endDate && endDate < startDate) throw badRequest('END_BEFORE_START')

    await prisma.recurringContribution.create({
      data: {
        id: randomId(),
        fundId,
        participantId,
        amount: input.amount,
        frequency: input.frequency,
        anchorDay: anchorFor(input.frequency, startDate),
        startDate,
        nextDate: startDate,
        endDate,
      },
    })
    return { ok: true }
  })

/** Changes apply from the next date on; generated movements stay as they are. */
export const updateContributionProcedure = groupProcedure
  .input(contributionInput.extend({ ...fields, nextDate: dateSchema }))
  .mutation(async ({ input }) => {
    const { groupId, contributionId, participantId, nextDate, endDate } = input
    await assertSavingsGroup(groupId, [participantId])
    const current = await findContribution(groupId, contributionId)
    if (current.fund.archivedAt) throw badRequest('FUND_ARCHIVED')

    const dateChanged = dayKey(nextDate) !== dayKey(current.nextDate)
    if (dateChanged && dayKey(nextDate) < todayKey()) {
      throw badRequest('NEXT_IN_PAST')
    }
    // Keep the original day of month (a 31st seen as 28 February) unless the
    // date or the frequency changed.
    const keepAnchor = !dateChanged && input.frequency === current.frequency

    await prisma.recurringContribution.update({
      where: { id: contributionId },
      data: {
        participantId,
        amount: input.amount,
        frequency: input.frequency,
        anchorDay: keepAnchor
          ? current.anchorDay
          : anchorFor(input.frequency, nextDate),
        nextDate,
        endDate: endDate ?? null,
      },
    })
    return { ok: true }
  })

export const setContributionActiveProcedure = groupProcedure
  .input(contributionInput.extend({ active: z.boolean() }))
  .mutation(async ({ input: { groupId, contributionId, active } }) => {
    const current = await findContribution(groupId, contributionId)
    if (current.fund.archivedAt) throw badRequest('FUND_ARCHIVED')
    await prisma.recurringContribution.update({
      where: { id: contributionId },
      data: {
        active,
        // Resuming does not owe what was missed while paused.
        ...(active && !current.active
          ? { nextDate: skipToDate(current, todayKey()) }
          : {}),
      },
    })
    return { ok: true }
  })

export const deleteContributionProcedure = groupProcedure
  .input(contributionInput)
  .mutation(async ({ input: { groupId, contributionId } }) => {
    await findContribution(groupId, contributionId)
    await prisma.$transaction([
      prisma.fundMovement.deleteMany({
        where: { recurringContributionId: contributionId, status: 'PENDING' },
      }),
      prisma.recurringContribution.delete({ where: { id: contributionId } }),
    ])
    return { ok: true }
  })
