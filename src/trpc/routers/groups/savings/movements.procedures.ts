import { prisma } from '@/lib/prisma'
import { randomId } from '@/lib/random'
import { groupProcedure } from '@/trpc/init'
import { z } from 'zod'
import {
  amountSchema,
  assertNotFuture,
  assertSavingsGroup,
  dateSchema,
  findFund,
  fundInput,
  groupInput,
  noteSchema,
  notFound,
  valueSchema,
} from './shared'

export const addMovementProcedure = groupProcedure
  .input(
    fundInput.extend({
      participantId: z.string().min(1),
      kind: z.enum(['CONTRIBUTION', 'WITHDRAWAL']),
      amount: amountSchema,
      date: dateSchema,
      note: noteSchema,
    }),
  )
  .mutation(async ({ input }) => {
    const { groupId, ...movement } = input
    await assertSavingsGroup(groupId, [movement.participantId])
    await findFund(groupId, movement.fundId, { writable: true })
    assertNotFuture(movement.date)
    await prisma.fundMovement.create({ data: { id: randomId(), ...movement } })
    return { ok: true }
  })

/** Confirms automatic movements, optionally correcting amount or date. */
export const confirmMovementsProcedure = groupProcedure
  .input(
    fundInput.extend({
      movements: z
        .array(
          z.object({
            id: z.string().min(1),
            amount: amountSchema.optional(),
            date: dateSchema.optional(),
          }),
        )
        .min(1)
        .max(800),
    }),
  )
  .mutation(async ({ input: { groupId, fundId, movements } }) => {
    await findFund(groupId, fundId, { writable: true })
    movements.forEach(({ date }) => date && assertNotFuture(date))
    // Already confirmed or unknown ids match nothing and are left alone.
    await prisma.$transaction(
      movements.map(({ id, amount, date }) =>
        prisma.fundMovement.updateMany({
          where: { id, fundId, status: 'PENDING' },
          data: { status: 'CONFIRMED', amount, date },
        }),
      ),
    )
    return { ok: true }
  })

export const deleteMovementProcedure = groupProcedure
  .input(groupInput.extend({ movementId: z.string().min(1) }))
  .mutation(async ({ input: { groupId, movementId } }) => {
    const { count } = await prisma.fundMovement.deleteMany({
      where: { id: movementId, fund: { groupId, archivedAt: null } },
    })
    if (count === 0) throw notFound()
    return { ok: true }
  })

export const addValuationProcedure = groupProcedure
  .input(
    fundInput.extend({
      value: valueSchema,
      valuedAt: dateSchema,
      recordedById: z.string().min(1),
      note: noteSchema,
    }),
  )
  .mutation(async ({ input }) => {
    const { groupId, ...valuation } = input
    await assertSavingsGroup(groupId, [valuation.recordedById])
    await findFund(groupId, valuation.fundId, { writable: true })
    assertNotFuture(valuation.valuedAt)
    await prisma.fundValuation.create({
      data: { id: randomId(), ...valuation },
    })
    return { ok: true }
  })

export const deleteValuationProcedure = groupProcedure
  .input(groupInput.extend({ valuationId: z.string().min(1) }))
  .mutation(async ({ input: { groupId, valuationId } }) => {
    const { count } = await prisma.fundValuation.deleteMany({
      where: { id: valuationId, fund: { groupId, archivedAt: null } },
    })
    if (count === 0) throw notFound()
    return { ok: true }
  })
