import { env } from '@/lib/env'
import {
  groupCookieName,
  serializeGroupCookie,
  signGroupToken,
  verifyGroupToken,
} from '@/lib/group-session'
import { prisma } from '@/lib/prisma'

export type CookieReader = (name: string) => string | undefined

export class MissingGroupSessionSecretError extends Error {
  constructor() {
    super(
      'GROUP_SESSION_SECRET is not set: group passwords cannot be set or entered.',
    )
  }
}

export function requireGroupSessionSecret(): string {
  if (!env.GROUP_SESSION_SECRET) throw new MissingGroupSessionSecretError()
  return env.GROUP_SESSION_SECRET
}

/**
 * The only query allowed to read a group's password hash; the Prisma client
 * omits it everywhere else. Returns `undefined` for a group that does not
 * exist, and `null` for one without a password.
 */
export async function getGroupPasswordHash(
  groupId: string,
): Promise<string | null | undefined> {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { passwordHash: true },
  })
  return group === null ? undefined : group.passwordHash
}

export function hasGroupSession(
  groupId: string,
  passwordHash: string,
  readCookie: CookieReader,
): boolean {
  const secret = env.GROUP_SESSION_SECRET
  // Without a secret no token can ever have been issued, so a protected group
  // stays locked instead of falling open.
  if (!secret) return false
  return verifyGroupToken(
    secret,
    readCookie(groupCookieName(groupId)),
    groupId,
    passwordHash,
  )
}

/**
 * Whether the request may read or change the group. Groups without a password
 * are open; a missing group is reported as accessible so callers keep their
 * existing "not found" behaviour.
 */
export async function canAccessGroup(
  groupId: string,
  readCookie: CookieReader,
): Promise<boolean> {
  const passwordHash = await getGroupPasswordHash(groupId)
  if (!passwordHash) return true
  return hasGroupSession(groupId, passwordHash, readCookie)
}

export function issueGroupSessionCookie(groupId: string, passwordHash: string) {
  const token = signGroupToken(
    requireGroupSessionSecret(),
    groupId,
    passwordHash,
  )
  return serializeGroupCookie(groupId, token)
}

/** Reads one cookie out of a raw `Cookie` request header. */
export function cookieReaderFromHeader(header: string | null): CookieReader {
  const cookies = new Map<string, string>()
  for (const part of (header ?? '').split(';')) {
    const index = part.indexOf('=')
    if (index < 0) continue
    cookies.set(part.slice(0, index).trim(), part.slice(index + 1).trim())
  }
  return (name) => cookies.get(name)
}
