'use client'

import { GroupPasswordErrors } from '@/lib/group-password-rules'
import { useTranslations } from 'next-intl'
import { useCallback } from 'react'

type PasswordError = {
  message: string
  data?: { retryAfterSeconds?: number } | null
}

/** Turns an error from the group password procedures into a sentence. */
export function usePasswordErrorMessage() {
  const t = useTranslations('GroupPassword')
  return useCallback(
    (error: PasswordError) => {
      switch (error.message) {
        case GroupPasswordErrors.wrongPassword:
          return t('wrongPassword')
        case GroupPasswordErrors.tooManyAttempts:
          return t('tooManyAttempts', {
            minutes: Math.max(
              1,
              Math.ceil((error.data?.retryAfterSeconds ?? 60) / 60),
            ),
          })
        case GroupPasswordErrors.notConfigured:
          return t('notConfigured')
        default:
          return t('genericError')
      }
    },
    [t],
  )
}
