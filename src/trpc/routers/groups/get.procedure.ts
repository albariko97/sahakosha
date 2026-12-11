import { getGroup } from '@/lib/api'
import { getGroupPasswordHash } from '@/lib/group-access'
import { groupProcedure } from '@/trpc/init'

export const getGroupProcedure = groupProcedure.query(
  async ({ input: { groupId } }) => {
    const [group, passwordHash] = await Promise.all([
      getGroup(groupId),
      getGroupPasswordHash(groupId),
    ])
    return { group: group && { ...group, hasPassword: !!passwordHash } }
  },
)
