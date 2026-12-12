'use client'

import { useCurrentGroup } from '@/app/groups/[groupId]/current-group-context'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import { useActiveUser } from '@/lib/hooks'
import { formatCurrency, getCurrencyFromGroup } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { Loader2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

/** Shows what closing the trip adds to the household, then merges it. */
export function MergeTripDialog({ onClose }: { onClose: () => void }) {
  const { group, groupId } = useCurrentGroup()
  const t = useTranslations('Trips.Merge')
  const locale = useLocale()
  const router = useRouter()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const activeUser = useActiveUser(groupId)
  const [rateText, setRateText] = useState('')
  const rate = Number(rateText.replace(',', '.'))
  const validRate = Number.isFinite(rate) && rate > 0 ? rate : undefined

  const preview = trpc.groups.trips.preview.useQuery(
    { groupId, rate: validRate },
    { retry: false },
  )
  const merge = trpc.groups.trips.merge.useMutation({
    onSuccess: async (result) => {
      await utils.invalidate()
      router.push(`/groups/${result.householdId}`)
    },
    onError: (error) =>
      toast({
        description:
          error.message === 'GROUP_LOCKED' ? t('householdLocked') : t('error'),
        variant: 'destructive',
      }),
  })

  if (!group) return null
  const needsRate = preview.error?.message === 'RATE_REQUIRED'
  const names = new Map(
    group.participants.map((p) => [p.householdParticipantId, p.name]),
  )

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        {(needsRate || (preview.data && !preview.data.sameCurrency)) && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="trip-rate">{t('rate')}</Label>
            <Input
              id="trip-rate"
              inputMode="decimal"
              value={rateText}
              onChange={(event) => setRateText(event.target.value)}
              placeholder="1.00"
            />
            <p className="text-xs text-muted-foreground">{t('rateHelp')}</p>
          </div>
        )}

        {preview.isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : preview.error && !needsRate ? (
          <p role="alert" className="text-sm text-destructive">
            {preview.error.message === 'UNLINKED_PARTICIPANT'
              ? t('unlinked')
              : t('error')}
          </p>
        ) : preview.data ? (
          preview.data.entries.length === 0 ? (
            <p className="text-sm">{t('settled')}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {preview.data.entries.map((entry) => (
                <li key={`${entry.paidBy}-${entry.paidFor}`}>
                  {t('entry', {
                    debtor: names.get(entry.paidFor) ?? '?',
                    creditor: names.get(entry.paidBy) ?? '?',
                    amount: formatCurrency(
                      getCurrencyFromGroup(preview.data.householdCurrency),
                      entry.amount,
                      locale,
                    ),
                    household: preview.data.householdName,
                  })}
                </li>
              ))}
            </ul>
          )
        ) : null}

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            disabled={!preview.data || merge.isPending}
            onClick={() =>
              merge.mutate({
                groupId,
                rate: validRate,
                participantId:
                  activeUser && activeUser !== 'None' ? activeUser : undefined,
              })
            }
          >
            {merge.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {t('confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
