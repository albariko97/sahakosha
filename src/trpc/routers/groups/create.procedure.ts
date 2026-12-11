import { createGroup } from '@/lib/api'
import { issueGroupSessionCookie } from '@/lib/group-access'
import { groupPasswordSchema, hashGroupPassword } from '@/lib/group-password'
import { groupFormSchema } from '@/lib/schemas'
import { baseProcedure } from '@/trpc/init'
import { z } from 'zod'
import { requireSessionSecret } from './password/verify'

export const createGroupProcedure = baseProcedure
  .input(
    z.object({
      groupFormValues: groupFormSchema,
      // Optional: protects the group from its first request on.
      password: groupPasswordSchema.optional(),
    }),
  )
  .mutation(async ({ ctx, input: { groupFormValues, password } }) => {
    let passwordHash: string | null = null
    if (password) {
      requireSessionSecret()
      passwordHash = await hashGroupPassword(password)
    }

    const group = await createGroup(groupFormValues, passwordHash)
    // The creator is signed in to their new group straight away.
    if (passwordHash) {
      ctx.setCookie(issueGroupSessionCookie(group.id, passwordHash))
    }
    return { groupId: group.id }
  })
