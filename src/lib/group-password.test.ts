/** @jest-environment node */
import {
  groupPasswordSchema,
  hashGroupPassword,
  verifyGroupPassword,
} from './group-password'

describe('group passwords', () => {
  it('hashes with argon2id and verifies only the right password', async () => {
    const hash = await hashGroupPassword('correct horse')
    expect(hash).toMatch(/^\$argon2id\$/)
    expect(hash).not.toContain('correct horse')
    expect(await verifyGroupPassword(hash, 'correct horse')).toBe(true)
    expect(await verifyGroupPassword(hash, 'wrong horse')).toBe(false)
  })

  it('salts every hash', async () => {
    expect(await hashGroupPassword('same')).not.toBe(
      await hashGroupPassword('same'),
    )
  })

  it('treats a malformed hash as a mismatch', async () => {
    expect(await verifyGroupPassword('not-a-hash', 'anything')).toBe(false)
  })

  it('accepts passwords between 4 and 128 characters', () => {
    expect(groupPasswordSchema.safeParse('abc').success).toBe(false)
    expect(groupPasswordSchema.safeParse('abcd').success).toBe(true)
    expect(groupPasswordSchema.safeParse('a'.repeat(129)).success).toBe(false)
  })
})
