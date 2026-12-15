import { prisma } from '@/lib/prisma'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

// Same ceiling as a budget: keeps sums inside an Int.
export const loanAmountSchema = z.number().int().positive().max(1_000_000_000)

export const loanFieldsSchema = z.object({
  title: z.string().trim().min(2).max(100),
  date: z.coerce.date(),
  amount: loanAmountSchema,
  lenderId: z.string().min(1),
  borrowerId: z.string().min(1),
  notes: z.string().max(1000).optional(),
})

export function badRequest(message: string) {
  return new TRPCError({ code: 'BAD_REQUEST', message })
}

/**
 * Loans exist in regular groups only: in a trip they would be left stranded
 * once the trip is archived.
 */
export async function assertLoanGroup(
  groupId: string,
  participantIds: string[] = [],
) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { kind: true, participants: { select: { id: true } } },
  })
  if (!group || group.kind !== 'STANDARD') {
    throw badRequest('Loans are only available in regular groups.')
  }
  const members = new Set(group.participants.map((p) => p.id))
  if (!participantIds.every((id) => members.has(id))) {
    throw badRequest('Unknown participant.')
  }
}
