import { restoreGroup } from '@/lib/api'
import { groupProcedure } from '@/trpc/init'
import { z } from 'zod'

export const restoreGroupProcedure = groupProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ input: { groupId, participantId } }) => {
    await restoreGroup(groupId, participantId)
  })
