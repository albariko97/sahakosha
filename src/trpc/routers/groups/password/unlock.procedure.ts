import { issueGroupSessionCookie } from '@/lib/group-access'
import { GROUP_PASSWORD_MAX } from '@/lib/group-password'
import { baseProcedure } from '@/trpc/init'
import { z } from 'zod'
import { checkGroupPassword } from './verify'

/** Exchanges a group's password for a session cookie for that group. */
export const unlockGroupProcedure = baseProcedure
  .input(
    z.object({
      groupId: z.string().min(1).max(64),
      password: z.string().min(1).max(GROUP_PASSWORD_MAX),
    }),
  )
  .mutation(async ({ ctx, input: { groupId, password } }) => {
    const passwordHash = await checkGroupPassword(ctx, groupId, password)
    if (passwordHash) {
      ctx.setCookie(issueGroupSessionCookie(groupId, passwordHash))
    }
    return { ok: true }
  })
