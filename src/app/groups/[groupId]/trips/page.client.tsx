'use client'

import { useCurrentGroup } from '@/app/groups/[groupId]/current-group-context'
import { Skeleton } from '@/components/ui/skeleton'
import { useTranslations } from 'next-intl'
import { TripsCard } from './trips-card'

export function TripsPageClient() {
  const { group } = useCurrentGroup()
  const t = useTranslations('Trips')

  if (!group) return <Skeleton className="h-32 w-full" />
  if (group.kind !== 'STANDARD') {
    return <p className="text-sm text-muted-foreground">{t('notInTrips')}</p>
  }
  return <TripsCard />
}
