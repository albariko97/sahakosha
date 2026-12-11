import {
  getGroupPasswordHash,
  requireGroupSessionSecret,
} from '@/lib/group-access'
import { verifyGroupPassword } from '@/lib/group-password'
import { GroupPasswordErrors } from '@/lib/group-password-rules'
import {
  consumeAttempts,
  groupUnlockRules,
  recordSuccessfulAttempt,
} from '@/lib/rate-limit'
import { RateLimitedError, TRPCContext } from '@/trpc/init'
import { TRPCError } from '@trpc/server'

const WRONG_PASSWORD = GroupPasswordErrors.wrongPassword

/**
 * Checks a password attempt for a group, counting it against the rate limits
 * first. Resolves to the group's current hash (`null` if it has none); throws
 * `TOO_MANY_REQUESTS` or `UNAUTHORIZED` otherwise. A group that does not exist
 * fails like a wrong password, so this cannot be used to probe for groups.
 */
export async function checkGroupPassword(
  ctx: TRPCContext,
  groupId: string,
  password: string,
): Promise<string | null> {
  requireSessionSecret()

  const rules = groupUnlockRules(groupId, ctx.ip)
  const limit = await consumeAttempts(rules)
  if (!limit.allowed) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: GroupPasswordErrors.tooManyAttempts,
      cause: new RateLimitedError(limit.retryAfterSeconds),
    })
  }

  const passwordHash = await getGroupPasswordHash(groupId)
  if (passwordHash === undefined) {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: WRONG_PASSWORD })
  }
  if (passwordHash === null) return null

  if (!(await verifyGroupPassword(passwordHash, password))) {
    throw new TRPCError({ code: 'UNAUTHORIZED', message: WRONG_PASSWORD })
  }

  await recordSuccessfulAttempt(rules)
  return passwordHash
}

export function requireSessionSecret() {
  try {
    return requireGroupSessionSecret()
  } catch (error) {
    throw new TRPCError({
      code: 'PRECONDITION_FAILED',
      message: GroupPasswordErrors.notConfigured,
      cause: error,
    })
  }
}
