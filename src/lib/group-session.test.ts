/** @jest-environment node */
import {
  GROUP_SESSION_MAX_AGE_SECONDS,
  groupCookieName,
  serializeClearedGroupCookie,
  serializeGroupCookie,
  signGroupToken,
  verifyGroupToken,
} from './group-session'

const secret = 'test-secret-that-is-long-enough-123456'
const otherSecret = 'another-secret-that-is-long-enough-789'
const hash = '$argon2id$v=19$m=19456,t=2,p=1$salt$hash'
const now = Date.UTC(2026, 11, 11)

describe('group session tokens', () => {
  const token = signGroupToken(secret, 'group-1', hash, now)

  it('accepts a token for the group and password it was issued for', () => {
    expect(verifyGroupToken(secret, token, 'group-1', hash, now)).toBe(true)
  })

  it('rejects a missing token', () => {
    expect(verifyGroupToken(secret, undefined, 'group-1', hash, now)).toBe(
      false,
    )
  })

  it('rejects the token for another group', () => {
    expect(verifyGroupToken(secret, token, 'group-2', hash, now)).toBe(false)
  })

  it('rejects the token once the password has changed', () => {
    expect(
      verifyGroupToken(secret, token, 'group-1', `${hash}-changed`, now),
    ).toBe(false)
  })

  it('rejects a token signed with another secret', () => {
    expect(verifyGroupToken(otherSecret, token, 'group-1', hash, now)).toBe(
      false,
    )
  })

  it('rejects an expired token', () => {
    const later = now + (GROUP_SESSION_MAX_AGE_SECONDS + 1) * 1000
    expect(verifyGroupToken(secret, token, 'group-1', hash, later)).toBe(false)
  })

  it('rejects a token whose payload was tampered with', () => {
    const [body, signature] = token.split('.')
    const payload = JSON.parse(
      Buffer.from(body, 'base64url').toString(),
    ) as Record<string, unknown>
    const forged = Buffer.from(
      JSON.stringify({ ...payload, g: 'group-2' }),
    ).toString('base64url')
    expect(
      verifyGroupToken(secret, `${forged}.${signature}`, 'group-2', hash, now),
    ).toBe(false)
  })

  it('rejects malformed tokens', () => {
    for (const malformed of ['', 'abc', 'a.b.c', `${token}.extra`, '.']) {
      expect(verifyGroupToken(secret, malformed, 'group-1', hash, now)).toBe(
        false,
      )
    }
  })
})

describe('group session cookies', () => {
  it('is HttpOnly, SameSite=Lax and scoped to the whole site', () => {
    const cookie = serializeGroupCookie('group-1', 'token')
    expect(cookie).toMatch(/^spliit_g_group-1=token; /)
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Lax')
    expect(cookie).toContain('Path=/')
    expect(cookie).toContain(`Max-Age=${GROUP_SESSION_MAX_AGE_SECONDS}`)
  })

  it('clears the cookie with an empty value and no lifetime', () => {
    expect(serializeClearedGroupCookie('group-1')).toMatch(
      new RegExp(`^${groupCookieName('group-1')}=; .*Max-Age=0`),
    )
  })
})
