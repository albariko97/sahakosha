/** @jest-environment node */
import { prisma } from './prisma'
import { consumeAttempts, groupUnlockRules } from './rate-limit'

jest.mock('./prisma', () => ({ prisma: { $queryRaw: jest.fn() } }))

const queryRaw = prisma.$queryRaw as unknown as jest.Mock
const now = new Date(Date.UTC(2026, 11, 11, 12, 0, 0))

describe('consumeAttempts', () => {
  const rules = groupUnlockRules('group-1', '203.0.113.7')

  it('allows attempts within both limits', async () => {
    queryRaw
      .mockResolvedValueOnce([{ count: 5, windowStart: now }])
      .mockResolvedValueOnce([{ count: 50, windowStart: now }])
    expect(await consumeAttempts(rules, now)).toEqual({ allowed: true })
  })

  it('blocks the sixth attempt from one client until its window ends', async () => {
    const windowStart = new Date(now.getTime() - 5 * 60 * 1000)
    queryRaw
      .mockResolvedValueOnce([{ count: 6, windowStart }])
      .mockResolvedValueOnce([{ count: 6, windowStart: now }])
    expect(await consumeAttempts(rules, now)).toEqual({
      allowed: false,
      retryAfterSeconds: 10 * 60,
    })
  })

  it('blocks every client once the group-wide limit is reached', async () => {
    queryRaw
      .mockResolvedValueOnce([{ count: 1, windowStart: now }])
      .mockResolvedValueOnce([{ count: 51, windowStart: now }])
    expect(await consumeAttempts(rules, now)).toEqual({
      allowed: false,
      retryAfterSeconds: 60 * 60,
    })
  })

  it('keys the client counter by IP and group', () => {
    expect(rules.map((rule) => rule.key)).toEqual([
      'ip:203.0.113.7:group-1',
      'group:group-1',
    ])
  })
})
