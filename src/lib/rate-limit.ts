import { prisma } from '@/lib/prisma'

/**
 * Fixed-window rate limiting for group password attempts, stored in Postgres so
 * it holds across server instances and restarts (and on serverless hosts).
 *
 * Every attempt is counted *before* the password is checked, so a burst of
 * parallel requests cannot slip past the limit while earlier ones are still
 * being verified.
 */

export type RateLimitRule = {
  key: string
  limit: number
  windowSeconds: number
}

export function groupUnlockRules(groupId: string, ip: string): RateLimitRule[] {
  return [
    // One client guessing at one group.
    { key: `ip:${ip}:${groupId}`, limit: 5, windowSeconds: 15 * 60 },
    // Many clients guessing at the same group (distributed brute force).
    { key: `group:${groupId}`, limit: 50, windowSeconds: 60 * 60 },
  ]
}

export type RateLimitResult =
  { allowed: true } | { allowed: false; retryAfterSeconds: number }

async function consume(rule: RateLimitRule, now: Date) {
  const windowStartCutoff = new Date(now.getTime() - rule.windowSeconds * 1000)
  // Atomic upsert: starts a new window once the previous one has elapsed.
  const rows = await prisma.$queryRaw<{ count: number; windowStart: Date }[]>`
    INSERT INTO "GroupUnlockAttempt" ("key", "count", "windowStart")
    VALUES (${rule.key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "GroupUnlockAttempt"."windowStart" <= ${windowStartCutoff} THEN 1
        ELSE "GroupUnlockAttempt"."count" + 1
      END,
      "windowStart" = CASE
        WHEN "GroupUnlockAttempt"."windowStart" <= ${windowStartCutoff} THEN ${now}
        ELSE "GroupUnlockAttempt"."windowStart"
      END
    RETURNING "count", "windowStart"
  `
  return rows[0]
}

export async function consumeAttempts(
  rules: RateLimitRule[],
  now: Date = new Date(),
): Promise<RateLimitResult> {
  let retryAfterSeconds = 0
  for (const rule of rules) {
    const { count, windowStart } = await consume(rule, now)
    if (count > rule.limit) {
      const windowEnd = windowStart.getTime() + rule.windowSeconds * 1000
      retryAfterSeconds = Math.max(
        retryAfterSeconds,
        Math.ceil((windowEnd - now.getTime()) / 1000),
      )
    }
  }
  return retryAfterSeconds > 0
    ? { allowed: false, retryAfterSeconds }
    : { allowed: true }
}

/**
 * After a correct password: forget the client's failures, and give the
 * attempt back to the group-wide counter so legitimate unlocks do not use up
 * the group's budget.
 */
export async function recordSuccessfulAttempt(rules: RateLimitRule[]) {
  const [clientRule, ...sharedRules] = rules
  await prisma.groupUnlockAttempt.deleteMany({ where: { key: clientRule.key } })
  for (const rule of sharedRules) {
    await prisma.groupUnlockAttempt.updateMany({
      where: { key: rule.key, count: { gt: 0 } },
      data: { count: { decrement: 1 } },
    })
  }
}

/** Deletes counters whose window ended long ago. Called from the cron job. */
export async function purgeStaleAttempts(now: Date = new Date()) {
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const { count } = await prisma.groupUnlockAttempt.deleteMany({
    where: { windowStart: { lt: cutoff } },
  })
  return count
}
