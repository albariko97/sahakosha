import type { Group } from '@/generated/prisma/browser'

/**
 * A group as the server hands it out: never with its password hash, which the
 * Prisma client omits globally (see `src/lib/prisma.ts`).
 */
export type PublicGroup = Omit<Group, 'passwordHash'>
