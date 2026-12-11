import { hash, verify } from '@node-rs/argon2'
import { z } from 'zod'
import { GROUP_PASSWORD_MAX, GROUP_PASSWORD_MIN } from './group-password-rules'

export { GROUP_PASSWORD_MAX, GROUP_PASSWORD_MIN }

export const groupPasswordSchema = z
  .string()
  .min(GROUP_PASSWORD_MIN, 'passwordMin')
  .max(GROUP_PASSWORD_MAX, 'passwordMax')

// argon2id with the OWASP-recommended minimum parameters (19 MiB, 2 passes).
const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const

export function hashGroupPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS)
}

export async function verifyGroupPassword(
  passwordHash: string,
  password: string,
): Promise<boolean> {
  try {
    return await verify(passwordHash, password)
  } catch {
    // A malformed hash is treated as a mismatch rather than a server error.
    return false
  }
}
