import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Stateless per-group session tokens, issued once a group's password has been
 * entered. A token is `base64url(payload).base64url(hmac)`, where the payload
 * names the group, an expiry and a fingerprint of the password hash it was
 * issued for: changing or removing the password changes the fingerprint, which
 * invalidates every token issued before without storing sessions anywhere.
 */

export const GROUP_SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60

type Payload = { g: string; exp: number; v: string }

export function groupCookieName(groupId: string) {
  // Group ids are url-safe (nanoid), so they are valid in a cookie name.
  return `spliit_g_${groupId}`
}

function hmac(secret: string, data: string) {
  return createHmac('sha256', secret).update(data).digest()
}

/** Fingerprint of a password hash, bound to the server secret. */
export function passwordFingerprint(secret: string, passwordHash: string) {
  return hmac(secret, `pw:${passwordHash}`).toString('base64url').slice(0, 16)
}

export function signGroupToken(
  secret: string,
  groupId: string,
  passwordHash: string,
  now: number = Date.now(),
): string {
  const payload: Payload = {
    g: groupId,
    exp: Math.floor(now / 1000) + GROUP_SESSION_MAX_AGE_SECONDS,
    v: passwordFingerprint(secret, passwordHash),
  }
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const signature = hmac(secret, body).toString('base64url')
  return `${body}.${signature}`
}

export function verifyGroupToken(
  secret: string,
  token: string | undefined,
  groupId: string,
  passwordHash: string,
  now: number = Date.now(),
): boolean {
  if (!token) return false
  const [body, signature, ...rest] = token.split('.')
  if (!body || !signature || rest.length > 0) return false

  const expected = hmac(secret, body)
  const given = Buffer.from(signature, 'base64url')
  if (given.length !== expected.length || !timingSafeEqual(given, expected))
    return false

  let payload: Payload
  try {
    payload = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8'),
    ) as Payload
  } catch {
    return false
  }

  return (
    payload.g === groupId &&
    typeof payload.exp === 'number' &&
    payload.exp > Math.floor(now / 1000) &&
    payload.v === passwordFingerprint(secret, passwordHash)
  )
}

export function serializeGroupCookie(
  groupId: string,
  value: string,
  maxAgeSeconds: number = GROUP_SESSION_MAX_AGE_SECONDS,
) {
  const parts = [
    `${groupCookieName(groupId)}=${value}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    'SameSite=Lax',
  ]
  if (process.env.NODE_ENV === 'production') parts.push('Secure')
  return parts.join('; ')
}

export function serializeClearedGroupCookie(groupId: string) {
  return serializeGroupCookie(groupId, '', 0)
}
