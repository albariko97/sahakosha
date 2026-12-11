import { getGroups } from '@/lib/api'
import { hasGroupSession } from '@/lib/group-access'
import { MAX_GROUPS_PER_QUERY } from '@/lib/group-query-limits'
import { prisma } from '@/lib/prisma'
import { baseProcedure } from '@/trpc/init'
import { z } from 'zod'

export const listGroupsProcedure = baseProcedure
  .input(
    z.object({
      groupIds: z.array(z.string().min(1).max(64)).max(MAX_GROUPS_PER_QUERY),
    }),
  )
  .query(async ({ ctx, input: { groupIds } }) => {
    const [groups, protectedGroups] = await Promise.all([
      getGroups(groupIds),
      prisma.group.findMany({
        where: { id: { in: groupIds }, passwordHash: { not: null } },
        select: { id: true, passwordHash: true },
      }),
    ])

    // Protected groups this browser has no session for reveal nothing beyond
    // the fact that they exist (so the client does not forget them).
    const lockedIds = new Set(
      protectedGroups
        .filter(
          ({ id, passwordHash }) =>
            !hasGroupSession(id, passwordHash!, ctx.readCookie),
        )
        .map(({ id }) => id),
    )

    return {
      groups: groups.map((group) =>
        lockedIds.has(group.id)
          ? { id: group.id, locked: true as const }
          : { ...group, locked: false as const },
      ),
    }
  })
