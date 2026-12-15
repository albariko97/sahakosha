'use client'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { trpc } from '@/trpc/client'
import { Landmark, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useState } from 'react'
import { FundDialog } from './fund-dialog'
import { gainColor, useSavings } from './use-savings'

export function SavingsPageClient() {
  const t = useTranslations('Savings')
  const { group, groupId, money, signed, percent, day } = useSavings()
  const [creating, setCreating] = useState(false)
  const { data } = trpc.groups.savings.list.useQuery(
    { groupId },
    { enabled: group?.kind === 'STANDARD' },
  )

  if (group && group.kind !== 'STANDARD') {
    return <p className="text-sm text-muted-foreground">{t('notInTrips')}</p>
  }
  if (!group || !data) return <Skeleton className="h-32 w-full" />

  return (
    <>
      <Card className="mb-4">
        <CardHeader className="flex-col items-start gap-3 space-y-0 sm:flex-row sm:justify-between">
          <div className="space-y-1.5">
            <CardTitle className="flex items-center gap-2">
              <Landmark className="h-5 w-5" />
              {t('title')}
            </CardTitle>
            <CardDescription>{t('description')}</CardDescription>
          </div>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="mr-1 h-4 w-4" />
            {t('newFund')}
          </Button>
        </CardHeader>
      </Card>

      {data.funds.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('empty')}</p>
      )}
      {data.funds.map(({ id, name, archivedAt, summary }) => (
        <Link key={id} href={`/groups/${groupId}/savings/${id}`}>
          <Card className="mb-3 hover:bg-accent">
            <CardContent className="flex flex-col gap-1 p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 break-words text-base font-medium">
                  {name}
                </span>
                {archivedAt ? (
                  <Badge variant="secondary" className="shrink-0">
                    {t('archived')}
                  </Badge>
                ) : (
                  summary.pendingCount > 0 && (
                    <Badge className="shrink-0 whitespace-nowrap">
                      {t('pendingBadge', { count: summary.pendingCount })}
                    </Badge>
                  )
                )}
              </div>
              <span className="text-muted-foreground">
                {t('netContributed', { amount: money(summary.expected) })}
                {summary.estimatedValue !== null &&
                  ` · ${t('value', { amount: money(summary.estimatedValue) })}`}
              </span>
              {summary.latest ? (
                <span className={gainColor(summary.latest.gain)}>
                  {t('returnAsOf', {
                    gain: signed(summary.latest.gain),
                    date: day(summary.latest.valuedAt),
                  })}
                  {summary.latest.ratio !== null &&
                    ` (${percent(summary.latest.ratio)})`}
                </span>
              ) : (
                <span className="text-muted-foreground">
                  {t('noValuation')}
                </span>
              )}
            </CardContent>
          </Card>
        </Link>
      ))}

      {creating && <FundDialog onClose={() => setCreating(false)} />}
    </>
  )
}
