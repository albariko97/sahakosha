'use client'

import { Button } from '@/components/ui/button'
import { addMonths } from '@/lib/budget'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

export function formatMonth(month: string, locale: string) {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleDateString(
    locale,
    { month: 'long', year: 'numeric', timeZone: 'UTC' },
  )
}

export function MonthSelector({
  month,
  currentMonth,
  onChange,
}: {
  month: string
  currentMonth: string
  onChange: (month: string) => void
}) {
  const locale = useLocale()
  const t = useTranslations('Budget')

  return (
    <div className="mb-4 flex items-center justify-between gap-2">
      <Button
        variant="outline"
        size="icon"
        aria-label={t('previousMonth')}
        onClick={() => onChange(addMonths(month, -1))}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <div className="flex flex-col items-center">
        <span className="font-semibold capitalize">
          {formatMonth(month, locale)}
        </span>
        {month !== currentMonth && (
          <Button
            variant="link"
            className="h-auto p-0 text-xs"
            onClick={() => onChange(currentMonth)}
          >
            {t('thisMonth')}
          </Button>
        )}
      </div>
      <Button
        variant="outline"
        size="icon"
        aria-label={t('nextMonth')}
        onClick={() => onChange(addMonths(month, 1))}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  )
}
