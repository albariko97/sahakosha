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
import { useToast } from '@/components/ui/use-toast'
import { useActiveUser } from '@/lib/hooks'
import { formatDate } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { Archive, Luggage } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useState } from 'react'
import { MergeTripDialog } from './merge-trip-dialog'

/**
 * Shown on top of a trip group: which household it belongs to and, depending
 * on its state, the button to close and merge it or the notice that it was
 * already merged (with the way back).
 */
export function TripNotice() {
  const { group, groupId } = useCurrentGroup()
  const t = useTranslations('Trips.Notice')
  const locale = useLocale()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const activeUser = useActiveUser(groupId)
  const [merging, setMerging] = useState(false)

  const reopen = trpc.groups.trips.reopen.useMutation({
    onSuccess: () => utils.invalidate(),
    onError: () =>
      toast({ description: t('reopenError'), variant: 'destructive' }),
  })

  if (!group || group.kind !== 'TRIP' || !group.parentGroupId) return null

  return (
    <Card className="mb-4">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          {group.mergedAt ? (
            <Archive className="h-4 w-4" />
          ) : (
            <Luggage className="h-4 w-4" />
          )}
          {group.mergedAt ? t('archivedTitle') : t('title')}
        </CardTitle>
        <CardDescription>
          {group.mergedAt
            ? t('archivedDescription', {
                date: formatDate(group.mergedAt, locale, {
                  dateStyle: 'long',
                }),
              })
            : t('description')}{' '}
          <Link
            href={`/groups/${group.parentGroupId}`}
            className="underline underline-offset-2"
          >
            {t('openHousehold')}
          </Link>
        </CardDescription>
      </CardHeader>
      <CardContent>
        {group.mergedAt ? (
          <Button
            variant="outline"
            size="sm"
            disabled={reopen.isPending}
            onClick={() =>
              reopen.mutate({
                groupId,
                participantId:
                  activeUser && activeUser !== 'None' ? activeUser : undefined,
              })
            }
          >
            {t('reopen')}
          </Button>
        ) : (
          <Button size="sm" onClick={() => setMerging(true)}>
            {t('closeAndMerge')}
          </Button>
        )}
        {merging && <MergeTripDialog onClose={() => setMerging(false)} />}
      </CardContent>
    </Card>
  )
}
