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
import { formatCurrency, formatDate, getCurrencyFromGroup } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { Archive, Loader2, Luggage, Plus } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FormEvent, useState } from 'react'

/** Trips of a household group, with the button to start a new one. */
export function TripsCard() {
  const { group, groupId } = useCurrentGroup()
  const t = useTranslations('Trips')
  const locale = useLocale()
  const [creating, setCreating] = useState(false)
  const { data } = trpc.groups.trips.list.useQuery(
    { groupId },
    { enabled: group?.kind === 'STANDARD' },
  )

  // Trips cannot be nested: only regular groups have a trips section.
  if (!group || group.kind !== 'STANDARD') return null
  const currency = getCurrencyFromGroup(group)

  return (
    <Card className="mb-4">
      <CardHeader className="flex-col items-start gap-3 space-y-0 sm:flex-row sm:justify-between">
        <div className="space-y-1.5">
          <CardTitle>{t('title')}</CardTitle>
          <CardDescription>{t('description')}</CardDescription>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setCreating(true)}>
          <Plus className="mr-1 h-4 w-4" />
          {t('new')}
        </Button>
      </CardHeader>
      <CardContent>
        {!data ? null : data.trips.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('empty')}</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {data.trips.map((trip) => (
              <li key={trip.id}>
                <Link
                  href={`/groups/${trip.id}`}
                  className="flex items-center justify-between gap-2 py-3 text-sm hover:bg-accent"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {trip.mergedAt ? (
                      <Archive className="h-4 w-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <Luggage className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="truncate">{trip.name}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {trip.mergedAt
                      ? t('mergedOn', {
                          date: formatDate(trip.mergedAt, locale, {
                            dateStyle: 'medium',
                          }),
                          amount: formatCurrency(
                            currency,
                            trip.mergedAmount,
                            locale,
                          ),
                        })
                      : t('open')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {creating && <NewTripDialog onClose={() => setCreating(false)} />}
    </Card>
  )
}

function NewTripDialog({ onClose }: { onClose: () => void }) {
  const { group, groupId } = useCurrentGroup()
  const t = useTranslations('Trips.New')
  const router = useRouter()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const [name, setName] = useState('')
  const [selected, setSelected] = useState<string[]>(
    () => group?.participants.map((p) => p.id) ?? [],
  )

  const create = trpc.groups.trips.create.useMutation({
    onSuccess: async ({ tripId }) => {
      await utils.groups.trips.invalidate()
      router.push(`/groups/${tripId}`)
    },
    onError: () => toast({ description: t('error'), variant: 'destructive' }),
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 2 || selected.length === 0) return
    create.mutate({ groupId, name: name.trim(), participantIds: selected })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="trip-name">{t('name')}</Label>
            <Input
              id="trip-name"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('namePlaceholder')}
            />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">
              {t('participants')}
            </legend>
            {group?.participants.map((participant) => (
              <label
                key={participant.id}
                className="flex items-center gap-2 text-sm"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(participant.id)}
                  onChange={(event) =>
                    setSelected((current) =>
                      event.target.checked
                        ? [...current, participant.id]
                        : current.filter((id) => id !== participant.id),
                    )
                  }
                />
                {participant.name}
              </label>
            ))}
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              disabled={
                create.isPending ||
                name.trim().length < 2 ||
                selected.length === 0
              }
            >
              {create.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t('create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
