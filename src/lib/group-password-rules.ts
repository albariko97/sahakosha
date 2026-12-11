// Shared by the server and the browser: must not import anything server-only.

export const GROUP_PASSWORD_MIN = 4
export const GROUP_PASSWORD_MAX = 128

/** Translation key under `GroupPassword` for an invalid new password, if any. */
export function groupPasswordProblem(
  password: string,
): 'passwordTooShort' | 'passwordTooLong' | null {
  if (password.length < GROUP_PASSWORD_MIN) return 'passwordTooShort'
  if (password.length > GROUP_PASSWORD_MAX) return 'passwordTooLong'
  return null
}

/** Error messages the password procedures throw, for the client to map. */
export const GroupPasswordErrors = {
  locked: 'GROUP_LOCKED',
  wrongPassword: 'WRONG_PASSWORD',
  tooManyAttempts: 'TOO_MANY_ATTEMPTS',
  notConfigured: 'GROUP_PASSWORDS_NOT_CONFIGURED',
} as const
