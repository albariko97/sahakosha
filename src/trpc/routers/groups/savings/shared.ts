import { prisma } from '@/lib/prisma'
import { dayKey } from '@/lib/savings'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

const MAX_AMOUNT = 1_000_000_000

export const amountSchema = z.number().int().positive().max(MAX_AMOUNT)
export const valueSchema = z.number().int().min(0).max(MAX_AMOUNT)

/** A date-only value: whatever time the client sends is dropped. */
export const dateSchema = z.coerce
  .date()
  .transform((date) => new Date(`${dayKey(date)}T00:00:00.000Z`))

export const fundNameSchema = z.string().trim().min(2).max(80)
export const noteSchema = z.string().trim().max(500).optional()

export const groupInput = z.object({ groupId: z.string().min(1) })
export const fundInput = groupInput.extend({ fundId: z.string().min(1) })

export function badRequest(message: string) {
  return new TRPCError({ code: 'BAD_REQUEST', message })
}

export function notFound() {
  return new TRPCError({ code: 'NOT_FOUND', message: 'Not found.' })
}

export function todayKey() {
  return dayKey(new Date())
}

/**
 * Money that already moved cannot be dated in the future. A day of slack covers
 * timezones ahead of UTC.
 */
export function assertNotFuture(date: Date) {
  const limit = new Date()
  limit.setUTCDate(limit.getUTCDate() + 1)
  if (dayKey(date) > dayKey(limit)) throw badRequest('FUTURE_DATE')
}

/** Savings exist in regular groups only, for members of that group. */
export async function assertSavingsGroup(
  groupId: string,
  participantIds: string[] = [],
) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { kind: true, participants: { select: { id: true } } },
  })
  if (!group || group.kind !== 'STANDARD') {
    throw badRequest('Savings are only available in regular groups.')
  }
  const members = new Set(group.participants.map((p) => p.id))
  if (!participantIds.every((id) => members.has(id))) {
    throw badRequest('Unknown participant.')
  }
}

/**
 * The fund, only if it belongs to the group the caller has access to. Pass
 * `writable` to also refuse archived funds.
 */
export async function findFund(
  groupId: string,
  fundId: string,
  { writable = false } = {},
) {
  const fund = await prisma.savingsFund.findFirst({
    where: { id: fundId, groupId },
  })
  if (!fund) throw notFound()
  if (writable && fund.archivedAt) throw badRequest('FUND_ARCHIVED')
  return fund
}
