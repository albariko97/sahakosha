'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { trpc } from '@/trpc/client'
import { ArrowLeft, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ReactNode, useState } from 'react'
import { FormDialog } from '../fields'
import { FundDialog } from '../fund-dialog'
import { gainColor, useSavings } from '../use-savings'
import {
  ConfirmDialog,
  Contribution,
  ContributionDialog,
  FundData,
  Movement,
  MovementDialog,
  ValuationDialog,
} from './dialogs'

type Open =
  | { type: 'contribute' | 'withdraw' | 'value' | 'edit' | 'deleteFund' }
  | { type: 'recurring'; contribution?: Contribution }
  | { type: 'confirm'; movement: Movement }
  | { type: 'delete'; title: string; run: () => void }
  | null

export function FundPageClient({ fundId }: { fundId: string }) {
  const t = useTranslations('Savings')
  const { group, groupId } = useSavings()
  const { data, error } = trpc.groups.savings.get.useQuery(
    { groupId, fundId },
    { enabled: group?.kind === 'STANDARD', retry: false },
  )

  if (group && group.kind !== 'STANDARD') {
    return <p className="text-sm text-muted-foreground">{t('notInTrips')}</p>
  }
  if (error) {
    return <p className="text-sm text-muted-foreground">{t('notFound')}</p>
  }
  if (!group || !data) return <Skeleton className="h-32 w-full" />
  return <Fund data={data} />
}

function Fund({ data }: { data: FundData }) {
  const t = useTranslations('Savings.Fund')
  const router = useRouter()
  const savings = useSavings()
  const { groupId, money, signed, percent, day, nameOf } = savings
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)

  const options = savings.mutationOptions
  const confirm = trpc.groups.savings.confirmMovements.useMutation(options)
  const removeMovement = trpc.groups.savings.deleteMovement.useMutation(options)
  const removeValuation =
    trpc.groups.savings.deleteValuation.useMutation(options)
  const setActive =
    trpc.groups.savings.setContributionActive.useMutation(options)
  const removeContribution =
    trpc.groups.savings.deleteContribution.useMutation(options)
  const archive = trpc.groups.savings.archiveFund.useMutation(options)
  const removeFund = trpc.groups.savings.deleteFund.useMutation()

  const { fund, summary, movements, contributions, history } = data
  const fundId = fund.id
  const archived = !!fund.archivedAt
  const pending = movements
    .filter((m) => m.status === 'PENDING')
    .sort((a, b) => a.date.getTime() - b.date.getTime())
  const confirmed = movements.filter((m) => m.status === 'CONFIRMED')
  const latest = summary.latest

  return (
    <>
      <Button variant="link" className="mb-1 h-auto p-0" asChild>
        <Link href={`/groups/${groupId}/savings`}>
          <ArrowLeft className="mr-1 h-4 w-4" />
          {t('back')}
        </Link>
      </Button>

      <Card className="mb-4">
        <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle>{fund.name}</CardTitle>
            {fund.description && (
              <p className="text-sm text-muted-foreground">
                {fund.description}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('edit')}
            onClick={() => setOpen({ type: 'edit' })}
          >
            <Pencil className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat label={t('expected')} value={money(summary.expected)} />
            <Stat
              label={
                latest
                  ? t('lastValue', { date: day(latest.valuedAt) })
                  : t('lastValueNone')
              }
              value={latest ? money(latest.value) : '—'}
            />
            <Stat
              label={t('return')}
              value={
                latest
                  ? `${signed(latest.gain)}${latest.ratio === null ? '' : ` (${percent(latest.ratio)})`}`
                  : '—'
              }
              className={latest ? gainColor(latest.gain) : ''}
            />
          </dl>
          {latest && summary.estimatedValue !== latest.value && (
            <p className="text-sm text-muted-foreground">
              {t('estimated', { amount: money(summary.estimatedValue!) })}
            </p>
          )}
          {archived ? (
            <p className="text-sm text-muted-foreground">{t('archivedNote')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setOpen({ type: 'contribute' })}>
                {t('contribute')}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setOpen({ type: 'withdraw' })}
              >
                {t('withdraw')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpen({ type: 'value' })}
              >
                {t('updateValue')}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {!archived && pending.length > 0 && (
        <Section
          title={t('pending', { count: pending.length })}
          className="border-amber-500"
          action={
            <Button
              size="sm"
              disabled={confirm.isPending}
              onClick={() =>
                confirm.mutate({
                  groupId,
                  fundId,
                  movements: pending.map(({ id }) => ({ id })),
                })
              }
            >
              {t('confirmAll')}
            </Button>
          }
        >
          {pending.map((movement) => (
            <Row
              stacked
              key={movement.id}
              text={`${nameOf(movement.participantId)} · ${money(movement.amount)} · ${day(movement.date)}`}
            >
              <Button
                size="sm"
                disabled={confirm.isPending}
                onClick={() =>
                  confirm.mutate({
                    groupId,
                    fundId,
                    movements: [{ id: movement.id }],
                  })
                }
              >
                {t('confirm')}
              </Button>
              <IconButton
                label={t('edit')}
                onClick={() => setOpen({ type: 'confirm', movement })}
              >
                <Pencil className="h-4 w-4" />
              </IconButton>
              <IconButton
                label={t('discard')}
                onClick={() =>
                  removeMovement.mutate({ groupId, movementId: movement.id })
                }
              >
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </Row>
          ))}
        </Section>
      )}

      <Section
        title={t('recurring')}
        action={
          !archived && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setOpen({ type: 'recurring' })}
            >
              <Plus className="mr-1 h-4 w-4" />
              {t('configure')}
            </Button>
          )
        }
      >
        {contributions.length === 0 && <Empty>{t('noRecurring')}</Empty>}
        {contributions.map((contribution) => (
          <Row
            stacked
            key={contribution.id}
            text={`${nameOf(contribution.participantId)} · ${money(contribution.amount)} · ${t(`Frequency.${contribution.frequency}`)}`}
            detail={
              contribution.active
                ? t('nextOn', { date: day(contribution.nextDate) })
                : t('paused')
            }
          >
            {!archived && (
              <>
                <IconButton
                  label={contribution.active ? t('pause') : t('resume')}
                  onClick={() =>
                    setActive.mutate({
                      groupId,
                      contributionId: contribution.id,
                      active: !contribution.active,
                    })
                  }
                >
                  {contribution.active ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </IconButton>
                <IconButton
                  label={t('edit')}
                  onClick={() => setOpen({ type: 'recurring', contribution })}
                >
                  <Pencil className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label={t('delete')}
                  onClick={() =>
                    setOpen({
                      type: 'delete',
                      title: t('deleteRecurring'),
                      run: () =>
                        removeContribution.mutate({
                          groupId,
                          contributionId: contribution.id,
                        }),
                    })
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </>
            )}
          </Row>
        ))}
      </Section>

      {summary.byParticipant.length > 0 && (
        <Section title={t('byPerson')}>
          {summary.byParticipant.map(({ participantId, total }) => (
            <Row key={participantId} text={nameOf(participantId)}>
              <span className="tabular-nums">{money(total)}</span>
            </Row>
          ))}
        </Section>
      )}

      <Card className="mb-4">
        <CardHeader>
          <CardTitle className="text-lg">{t('history')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="movements">
            <TabsList>
              <TabsTrigger value="movements">{t('movements')}</TabsTrigger>
              <TabsTrigger value="valuations">{t('valuations')}</TabsTrigger>
            </TabsList>
            <TabsContent value="movements" className="divide-y">
              {confirmed.length === 0 && <Empty>{t('noMovements')}</Empty>}
              {confirmed.map((movement) => (
                <Row
                  key={movement.id}
                  text={`${day(movement.date)} · ${nameOf(movement.participantId)}`}
                  detail={[
                    movement.kind === 'WITHDRAWAL'
                      ? t('withdrawal')
                      : movement.source === 'RECURRING'
                        ? t('automatic')
                        : t('contribution'),
                    movement.note,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                >
                  <span
                    className={`tabular-nums ${movement.kind === 'WITHDRAWAL' ? 'text-amber-700' : ''}`}
                  >
                    {movement.kind === 'WITHDRAWAL' ? '−' : '+'}
                    {money(movement.amount)}
                  </span>
                  {!archived && (
                    <IconButton
                      label={t('delete')}
                      onClick={() =>
                        setOpen({
                          type: 'delete',
                          title: t('deleteMovement'),
                          run: () =>
                            removeMovement.mutate({
                              groupId,
                              movementId: movement.id,
                            }),
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </IconButton>
                  )}
                </Row>
              ))}
            </TabsContent>
            <TabsContent value="valuations" className="divide-y">
              {history.length === 0 && <Empty>{t('noValuations')}</Empty>}
              {history.map((entry) => (
                <Row
                  stacked
                  key={entry.id}
                  text={`${day(entry.valuedAt)} · ${money(entry.value)}`}
                  detail={[
                    t('expectedThen', { amount: money(entry.expected) }),
                    entry.change !== null &&
                      t('change', { amount: signed(entry.change) }),
                    nameOf(entry.recordedById),
                    entry.note,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                >
                  <span
                    className={`text-right tabular-nums ${gainColor(entry.gain)}`}
                  >
                    {signed(entry.gain)}
                    {entry.ratio !== null && ` (${percent(entry.ratio)})`}
                  </span>
                  {!archived && (
                    <IconButton
                      label={t('delete')}
                      onClick={() =>
                        setOpen({
                          type: 'delete',
                          title: t('deleteValuation'),
                          run: () =>
                            removeValuation.mutate({
                              groupId,
                              valuationId: entry.id,
                            }),
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </IconButton>
                  )}
                </Row>
              ))}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            archive.mutate({ groupId, fundId, archived: !archived })
          }
        >
          {archived ? t('unarchive') : t('archive')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="text-destructive"
          onClick={() => setOpen({ type: 'deleteFund' })}
        >
          {t('deleteFund')}
        </Button>
      </div>

      {(open?.type === 'contribute' || open?.type === 'withdraw') && (
        <MovementDialog
          data={data}
          kind={open.type === 'withdraw' ? 'WITHDRAWAL' : 'CONTRIBUTION'}
          onClose={close}
        />
      )}
      {open?.type === 'value' && (
        <ValuationDialog data={data} onClose={close} />
      )}
      {open?.type === 'edit' && <FundDialog fund={fund} onClose={close} />}
      {open?.type === 'recurring' && (
        <ContributionDialog
          fundId={fundId}
          contribution={open.contribution}
          onClose={close}
        />
      )}
      {open?.type === 'confirm' && (
        <ConfirmDialog
          fundId={fundId}
          movement={open.movement}
          onClose={close}
        />
      )}
      {open?.type === 'delete' && (
        <FormDialog
          title={open.title}
          description={t('cannotUndo')}
          submitLabel={t('delete')}
          destructive
          onClose={close}
          onSubmit={() => {
            open.run()
            close()
          }}
        />
      )}
      {open?.type === 'deleteFund' && (
        <FormDialog
          title={t('deleteFundTitle')}
          description={t('deleteFundDescription')}
          submitLabel={t('delete')}
          destructive
          pending={removeFund.isPending}
          onClose={close}
          onSubmit={() =>
            removeFund.mutate(
              { groupId, fundId },
              { onSuccess: () => router.push(`/groups/${groupId}/savings`) },
            )
          }
        />
      )}
    </>
  )
}

function Stat({
  label,
  value,
  className = '',
}: {
  label: string
  value: string
  className?: string
}) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`text-xl font-semibold tabular-nums ${className}`}>
        {value}
      </dd>
    </div>
  )
}

function Section({
  title,
  action,
  className,
  children,
}: {
  title: string
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <Card className={`mb-4 ${className ?? ''}`}>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-lg">{title}</CardTitle>
        {action}
      </CardHeader>
      <CardContent className="divide-y">{children}</CardContent>
    </Card>
  )
}

function Row({
  text,
  detail,
  stacked,
  children,
}: {
  text: string
  detail?: string
  /** Actions go below the text on narrow screens. */
  stacked?: boolean
  children?: ReactNode
}) {
  return (
    <div
      className={`flex justify-between gap-2 py-2 text-sm ${stacked ? 'flex-col sm:flex-row sm:items-center' : 'items-center'}`}
    >
      <div className="min-w-0 break-words">
        <div>{text}</div>
        {detail && (
          <div className="text-xs text-muted-foreground">{detail}</div>
        )}
      </div>
      <div
        className={`flex shrink-0 items-center gap-1 ${stacked ? 'justify-end' : ''}`}
      >
        {children}
      </div>
    </div>
  )
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-muted-foreground">{children}</p>
}
