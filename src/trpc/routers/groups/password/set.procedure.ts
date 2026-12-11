import { ActivityType } from '@/generated/prisma/client'
import { logActivity } from '@/lib/api'
import {
  getGroupPasswordHash,
  issueGroupSessionCookie,
} from '@/lib/group-access'
import {
  GROUP_PASSWORD_MAX,
  groupPasswordSchema,
  hashGroupPassword,
} from '@/lib/group-password'
import { prisma } from '@/lib/prisma'
import { groupProcedure } from '@/trpc/init'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'
import { checkGroupPassword, requireSessionSecret } from './verify'

/**
 * Adds a password to a group, or changes it. Changing it requires the current
 * one, and signs every other browser out (their tokens no longer match).
 */
export const setGroupPasswordProcedure = groupProcedure
  .input(
    z.object({
      currentPassword: z.string().max(GROUP_PASSWORD_MAX).optional(),
      newPassword: groupPasswordSchema,
      participantId: z.string().optional(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const { groupId, currentPassword, newPassword, participantId } = input
    requireSessionSecret()

    const existingHash = await getGroupPasswordHash(groupId)
    if (existingHash === undefined) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Group not found.' })
    }
    if (existingHash) {
      await checkGroupPassword(ctx, groupId, currentPassword ?? '')
    }

    const passwordHash = await hashGroupPassword(newPassword)
    await prisma.group.update({
      where: { id: groupId },
      data: { passwordHash },
    })
    await logActivity(groupId, ActivityType.UPDATE_GROUP, { participantId })

    ctx.setCookie(issueGroupSessionCookie(groupId, passwordHash))
    return { ok: true }
  })
