'use client'

import { useCurrentGroup } from '@/app/groups/[groupId]/current-group-context'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useActiveUser } from '@/lib/hooks'
import { formatCurrency, getCurrencyFromGroup } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { ChevronDown, HandCoins, Plus } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { LoanCard } from './loan-card'
import { LoanDialog } from './loan-dialog'

export function LoansPageClient() {
  const t = useTranslations('Loans')
  const locale = useLocale()
  const { groupId, group } = useCurrentGroup()
  const activeUser = useActiveUser(groupId)
  const participantId =
    activeUser && activeUser !== 'None' ? activeUser : undefined
  const [creating, setCreating] = useState(false)
  const [showPaid, setShowPaid] = useState(false)

  const { data } = trpc.groups.loans.list.useQuery(
    { groupId },
    { enabled: group?.kind === 'STANDARD' },
  )

  if (group && group.kind !== 'STANDARD') {
    return <p className="text-sm text-muted-foreground">{t('notInTrips')}</p>
  }
  if (!group || !data) return <Skeleton className="h-32 w-full" />

  const currency = getCurrencyFromGroup(group)
  const nameOf = (id: string) =>
    group.participants.find((p) => p.id === id)?.name ?? '?'
  const open = data.loans.filter((loan) => loan.status === 'open')
  const paid = data.loans.filter((loan) => loan.status === 'paid')

  return (
    <>
      <Card className="mb-4 border-l-4 border-l-emerald-600">
        <CardHeader className="flex-col items-start gap-3 space-y-0 sm:flex-row sm:justify-between">
          <div className="space-y-1.5">
            <CardTitle className="flex items-center gap-2">
              <HandCoins className="h-5 w-5" />
              {t('title')}
            </CardTitle>
            <CardDescription>{t('description')}</CardDescription>
          </div>
          <Button
            size="sm"
            disabled={group.participants.length < 2}
            onClick={() => setCreating(true)}
          >
            <Plus className="mr-1 h-4 w-4" />
            {t('new')}
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-1">
          {data.debts.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('noDebts')}</p>
          ) : (
            data.debts.map((debt) => (
              <p key={`${debt.from}-${debt.to}`} className="font-medium">
                {t('debt', {
                  from: nameOf(debt.from),
                  to: nameOf(debt.to),
                  amount: formatCurrency(currency, debt.amount, locale),
                })}
              </p>
            ))
          )}
        </CardContent>
      </Card>

      {data.loans.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('empty')}</p>
      )}
      {open.map((loan) => (
        <LoanCard
          key={loan.id}
          loan={loan}
          currency={currency}
          participantId={participantId}
        />
      ))}

      {paid.length > 0 && (
        <>
          <Button
            variant="ghost"
            className="mb-2"
            aria-expanded={showPaid}
            onClick={() => setShowPaid((value) => !value)}
          >
            <ChevronDown
              className={`mr-1 h-4 w-4 transition-transform ${showPaid ? 'rotate-180' : ''}`}
            />
            {t('paidSection', { count: paid.length })}
          </Button>
          {showPaid &&
            paid.map((loan) => (
              <LoanCard
                key={loan.id}
                loan={loan}
                currency={currency}
                participantId={participantId}
              />
            ))}
        </>
      )}

      {creating && (
        <LoanDialog
          currency={currency}
          participantId={participantId}
          onClose={() => setCreating(false)}
        />
      )}
    </>
  )
}
