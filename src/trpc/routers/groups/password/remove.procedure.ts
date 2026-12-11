import { ActivityType } from '@/generated/prisma/client'
import { logActivity } from '@/lib/api'
import { GROUP_PASSWORD_MAX } from '@/lib/group-password'
import { serializeClearedGroupCookie } from '@/lib/group-session'
import { prisma } from '@/lib/prisma'
import { groupProcedure } from '@/trpc/init'
import { z } from 'zod'
import { checkGroupPassword } from './verify'

/** Removes a group's password, which requires entering it once more. */
export const removeGroupPasswordProcedure = groupProcedure
  .input(
    z.object({
      currentPassword: z.string().min(1).max(GROUP_PASSWORD_MAX),
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const { groupId, currentPassword, participantId } = input
    const existingHash = await checkGroupPassword(ctx, groupId, currentPassword)
    if (existingHash === null) return { ok: true }

    await prisma.group.update({
      where: { id: groupId },
      data: { passwordHash: null },
    })
    await logActivity(groupId, ActivityType.UPDATE_GROUP, { participantId })

    ctx.setCookie(serializeClearedGroupCookie(groupId))
    return { ok: true }
  })
