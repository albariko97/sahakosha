'use client'

import { useCurrentGroup } from '@/app/groups/[groupId]/current-group-context'
import { useToast } from '@/components/ui/use-toast'
import {
  formatCurrency,
  formatDateOnly,
  getCurrencyFromGroup,
} from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { useLocale, useTranslations } from 'next-intl'

/** What every savings screen needs: formatting, names and shared handlers. */
export function useSavings() {
  const { group, groupId } = useCurrentGroup()
  const locale = useLocale()
  const t = useTranslations('Savings')
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const currency = getCurrencyFromGroup(
    group ?? { currency: '', currencyCode: null },
  )

  const money = (amount: number) => formatCurrency(currency, amount, locale)

  return {
    group,
    groupId,
    currency,
    money,
    /** A return, with an explicit sign for gains. */
    signed: (amount: number) => `${amount > 0 ? '+' : ''}${money(amount)}`,
    percent: (ratio: number) =>
      new Intl.NumberFormat(locale, {
        style: 'percent',
        maximumFractionDigits: 1,
        signDisplay: 'exceptZero',
      }).format(ratio),
    day: (date: Date) => formatDateOnly(date, locale, { dateStyle: 'medium' }),
    nameOf: (id: string) =>
      group?.participants.find((p) => p.id === id)?.name ?? '?',
    mutationOptions: {
      onSuccess: () => utils.groups.savings.invalidate(),
      onError: (error: { message: string }) => {
        const known = [
          'FUTURE_DATE',
          'START_TOO_OLD',
          'END_BEFORE_START',
          'NEXT_IN_PAST',
          'FUND_ARCHIVED',
        ]
        toast({
          description: t(
            `Errors.${known.includes(error.message) ? error.message : 'generic'}`,
          ),
          variant: 'destructive',
        })
      },
    },
  }
}

export const gainColor = (gain: number) =>
  gain > 0 ? 'text-emerald-700' : gain < 0 ? 'text-red-600' : ''
