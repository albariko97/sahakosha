import { prisma } from '@/lib/prisma'
import { randomId } from '@/lib/random'
import { getValuationHistory, summarizeFund } from '@/lib/savings'
import { groupProcedure } from '@/trpc/init'
import { z } from 'zod'
import { generateDueMovements } from './generate'
import {
  assertSavingsGroup,
  findFund,
  fundInput,
  fundNameSchema,
  groupInput,
  noteSchema,
  todayKey,
} from './shared'

export const listFundsProcedure = groupProcedure
  .input(groupInput)
  .query(async ({ input: { groupId } }) => {
    await generateDueMovements(groupId)
    const funds = await prisma.savingsFund.findMany({
      where: { groupId },
      include: { movements: true, valuations: true },
      orderBy: { createdAt: 'asc' },
    })
    const today = todayKey()
    return {
      funds: funds.map(({ movements, valuations, ...fund }) => ({
        ...fund,
        summary: summarizeFund(movements, valuations, today),
      })),
    }
  })

export const getFundProcedure = groupProcedure
  .input(fundInput)
  .query(async ({ input: { groupId, fundId } }) => {
    await generateDueMovements(groupId)
    const fund = await findFund(groupId, fundId)
    const [movements, valuations, contributions] = await Promise.all([
      prisma.fundMovement.findMany({
        where: { fundId },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.fundValuation.findMany({ where: { fundId } }),
      prisma.recurringContribution.findMany({
        where: { fundId },
        orderBy: { nextDate: 'asc' },
      }),
    ])
    return {
      fund,
      movements,
      contributions,
      history: getValuationHistory(movements, valuations),
      summary: summarizeFund(movements, valuations, todayKey()),
    }
  })

export const createFundProcedure = groupProcedure
  .input(groupInput.extend({ name: fundNameSchema, description: noteSchema }))
  .mutation(async ({ input: { groupId, name, description } }) => {
    await assertSavingsGroup(groupId)
    const fund = await prisma.savingsFund.create({
      data: { id: randomId(), groupId, name, description },
    })
    return { fundId: fund.id }
  })

export const updateFundProcedure = groupProcedure
  .input(fundInput.extend({ name: fundNameSchema, description: noteSchema }))
  .mutation(async ({ input: { groupId, fundId, name, description } }) => {
    await findFund(groupId, fundId)
    await prisma.savingsFund.update({
      where: { id: fundId },
      data: { name, description: description ?? null },
    })
    return { ok: true }
  })

export const archiveFundProcedure = groupProcedure
  .input(fundInput.extend({ archived: z.boolean() }))
  .mutation(async ({ input: { groupId, fundId, archived } }) => {
    await findFund(groupId, fundId)
    await prisma.$transaction([
      prisma.savingsFund.update({
        where: { id: fundId },
        data: { archivedAt: archived ? new Date() : null },
      }),
      // Paused, not resumed on the way back: resuming skips the missed dates.
      ...(archived
        ? [
            prisma.recurringContribution.updateMany({
              where: { fundId },
              data: { active: false },
            }),
          ]
        : []),
    ])
    return { ok: true }
  })

export const deleteFundProcedure = groupProcedure
  .input(fundInput)
  .mutation(async ({ input: { groupId, fundId } }) => {
    await findFund(groupId, fundId)
    await prisma.savingsFund.delete({ where: { id: fundId } })
    return { ok: true }
  })
