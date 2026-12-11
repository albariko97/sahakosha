/** @jest-environment node */
import { canAccessGroup, cookieReaderFromHeader } from './group-access'
import { groupCookieName, signGroupToken } from './group-session'
import { prisma } from './prisma'

const secret = 'test-secret-that-is-long-enough-123456'

jest.mock('./env', () => ({
  env: { GROUP_SESSION_SECRET: 'test-secret-that-is-long-enough-123456' },
}))
jest.mock('./prisma', () => ({
  prisma: { group: { findUnique: jest.fn() } },
}))

const findUnique = prisma.group.findUnique as jest.Mock

describe('canAccessGroup', () => {
  const noCookies = () => undefined

  it('lets anyone into a group without a password', async () => {
    findUnique.mockResolvedValue({ passwordHash: null })
    expect(await canAccessGroup('group-1', noCookies)).toBe(true)
  })

  it('leaves a missing group to the "not found" handling', async () => {
    findUnique.mockResolvedValue(null)
    expect(await canAccessGroup('group-1', noCookies)).toBe(true)
  })

  it('keeps a protected group locked without a session cookie', async () => {
    findUnique.mockResolvedValue({ passwordHash: 'hash' })
    expect(await canAccessGroup('group-1', noCookies)).toBe(false)
  })

  it('opens a protected group with a valid session cookie', async () => {
    findUnique.mockResolvedValue({ passwordHash: 'hash' })
    const token = signGroupToken(secret, 'group-1', 'hash')
    const readCookie = cookieReaderFromHeader(
      `other=1; ${groupCookieName('group-1')}=${token}`,
    )
    expect(await canAccessGroup('group-1', readCookie)).toBe(true)
  })

  it("does not accept one group's session for another", async () => {
    findUnique.mockResolvedValue({ passwordHash: 'hash' })
    const token = signGroupToken(secret, 'group-1', 'hash')
    const readCookie = cookieReaderFromHeader(
      `${groupCookieName('group-2')}=${token}`,
    )
    expect(await canAccessGroup('group-2', readCookie)).toBe(false)
  })

  it('only ever selects the hash, never the whole group', async () => {
    findUnique.mockResolvedValue({ passwordHash: null })
    await canAccessGroup('group-1', noCookies)
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 'group-1' },
      select: { passwordHash: true },
    })
  })
})
