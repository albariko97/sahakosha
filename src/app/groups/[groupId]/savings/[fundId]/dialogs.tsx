'use client'

import {
  parseAmount,
  todayInputValue,
} from '@/app/groups/[groupId]/loans/utils'
import { useActiveUser } from '@/lib/hooks'
import { expectedAt, pendingUpTo } from '@/lib/savings'
import { amountAsMinorUnits, formatAmountAsDecimal } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { AppRouterOutput } from '@/trpc/routers/_app'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Field, FormDialog, SelectField } from '../fields'
import { gainColor, useSavings } from '../use-savings'

export type FundData = AppRouterOutput['groups']['savings']['get']
export type Movement = FundData['movements'][number]
export type Contribution = FundData['contributions'][number]

const inputDate = (date: Date) => date.toISOString().slice(0, 10)

function useParticipantField(initial?: string) {
  const { group, groupId } = useSavings()
  const activeUser = useActiveUser(groupId)
  const [chosen, setChosen] = useState<string | null>(initial ?? null)
  const participants = group?.participants ?? []
  const fallback =
    participants.find((p) => p.id === activeUser)?.id ??
    participants[0]?.id ??
    ''
  return {
    participantId: chosen ?? fallback,
    setParticipantId: setChosen,
    options: participants.map((p) => ({ value: p.id, label: p.name })),
  }
}

/** A manual contribution or withdrawal. */
export function MovementDialog({
  data,
  kind,
  onClose,
}: {
  data: FundData
  kind: 'CONTRIBUTION' | 'WITHDRAWAL'
  onClose: () => void
}) {
  const t = useTranslations('Savings.Movement')
  const { groupId, currency, money, mutationOptions } = useSavings()
  const person = useParticipantField()
  const [amountText, setAmountText] = useState('')
  const [date, setDate] = useState(todayInputValue)
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const add = trpc.groups.savings.addMovement.useMutation(mutationOptions)

  const value = parseAmount(amountText)
  const amount = value === null ? null : amountAsMinorUnits(value, currency)
  const available = data.summary.estimatedValue ?? data.summary.expected

  return (
    <FormDialog
      title={kind === 'WITHDRAWAL' ? t('withdrawTitle') : t('contributeTitle')}
      pending={add.isPending}
      problem={problem}
      onClose={onClose}
      onSubmit={() => {
        if (amount === null) return setProblem(t('invalidAmount'))
        add.mutate(
          {
            groupId,
            fundId: data.fund.id,
            participantId: person.participantId,
            kind,
            amount,
            date: new Date(date),
            note: note.trim() || undefined,
          },
          { onSuccess: onClose },
        )
      }}
    >
      <SelectField
        label={t('who')}
        value={person.participantId}
        onChange={person.setParticipantId}
        options={person.options}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={`${t('amount')} (${currency.symbol})`}
          value={amountText}
          onChange={setAmountText}
          inputMode="decimal"
          autoFocus
        />
        <Field
          label={t('date')}
          value={date}
          onChange={setDate}
          type="date"
          required
        />
      </div>
      <Field label={t('note')} value={note} onChange={setNote} />
      {kind === 'WITHDRAWAL' && amount !== null && amount > available && (
        <p className="text-sm text-amber-700">
          {t('aboveAvailable', { amount: money(available) })}
        </p>
      )}
    </FormDialog>
  )
}

/** Corrects a pending movement while confirming it. */
export function ConfirmDialog({
  fundId,
  movement,
  onClose,
}: {
  fundId: string
  movement: Movement
  onClose: () => void
}) {
  const t = useTranslations('Savings.Movement')
  const { groupId, currency, nameOf, mutationOptions } = useSavings()
  const [amountText, setAmountText] = useState(() =>
    formatAmountAsDecimal(movement.amount, currency),
  )
  const [date, setDate] = useState(inputDate(movement.date))
  const [problem, setProblem] = useState<string | null>(null)
  const confirm =
    trpc.groups.savings.confirmMovements.useMutation(mutationOptions)

  return (
    <FormDialog
      title={t('confirmTitle', { name: nameOf(movement.participantId) })}
      submitLabel={t('confirm')}
      pending={confirm.isPending}
      problem={problem}
      onClose={onClose}
      onSubmit={() => {
        const value = parseAmount(amountText)
        if (value === null) return setProblem(t('invalidAmount'))
        confirm.mutate(
          {
            groupId,
            fundId,
            movements: [
              {
                id: movement.id,
                amount: amountAsMinorUnits(value, currency),
                date: new Date(date),
              },
            ],
          },
          { onSuccess: onClose },
        )
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={`${t('amount')} (${currency.symbol})`}
          value={amountText}
          onChange={setAmountText}
          inputMode="decimal"
          autoFocus
        />
        <Field
          label={t('date')}
          value={date}
          onChange={setDate}
          type="date"
          required
        />
      </div>
    </FormDialog>
  )
}

/** Creates or edits a recurring contribution. */
export function ContributionDialog({
  fundId,
  contribution,
  onClose,
}: {
  fundId: string
  contribution?: Contribution
  onClose: () => void
}) {
  const t = useTranslations('Savings.Recurring')
  const { groupId, currency, mutationOptions } = useSavings()
  const person = useParticipantField(contribution?.participantId)
  const [amountText, setAmountText] = useState(() =>
    contribution ? formatAmountAsDecimal(contribution.amount, currency) : '',
  )
  const [frequency, setFrequency] = useState<string>(
    contribution?.frequency ?? 'MONTHLY',
  )
  // New: when it starts. Editing: when the next one falls.
  const [date, setDate] = useState(() =>
    contribution ? inputDate(contribution.nextDate) : todayInputValue(),
  )
  const [endDate, setEndDate] = useState(
    contribution?.endDate ? inputDate(contribution.endDate) : '',
  )
  const [problem, setProblem] = useState<string | null>(null)
  const create =
    trpc.groups.savings.createContribution.useMutation(mutationOptions)
  const update =
    trpc.groups.savings.updateContribution.useMutation(mutationOptions)

  return (
    <FormDialog
      title={contribution ? t('editTitle') : t('newTitle')}
      description={t('description')}
      pending={create.isPending || update.isPending}
      problem={problem}
      onClose={onClose}
      onSubmit={() => {
        const value = parseAmount(amountText)
        if (value === null) return setProblem(t('invalidAmount'))
        const fields = {
          groupId,
          participantId: person.participantId,
          amount: amountAsMinorUnits(value, currency),
          frequency: frequency as Contribution['frequency'] & 'MONTHLY',
          endDate: endDate ? new Date(endDate) : null,
        }
        if (contribution) {
          update.mutate(
            {
              ...fields,
              contributionId: contribution.id,
              nextDate: new Date(date),
            },
            { onSuccess: onClose },
          )
        } else {
          create.mutate(
            { ...fields, fundId, startDate: new Date(date) },
            { onSuccess: onClose },
          )
        }
      }}
    >
      <SelectField
        label={t('who')}
        value={person.participantId}
        onChange={person.setParticipantId}
        options={person.options}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={`${t('amount')} (${currency.symbol})`}
          value={amountText}
          onChange={setAmountText}
          inputMode="decimal"
          autoFocus
        />
        <SelectField
          label={t('frequency')}
          value={frequency}
          onChange={setFrequency}
          options={(['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const).map(
            (value) => ({ value, label: t(`Frequency.${value}`) }),
          )}
        />
        <Field
          label={contribution ? t('next') : t('from')}
          value={date}
          onChange={setDate}
          type="date"
          required
        />
        <Field
          label={t('until')}
          value={endDate}
          onChange={setEndDate}
          type="date"
        />
      </div>
    </FormDialog>
  )
}

/** Records what the fund is really worth, showing the return before saving. */
export function ValuationDialog({
  data,
  onClose,
}: {
  data: FundData
  onClose: () => void
}) {
  const t = useTranslations('Savings.Valuation')
  const { groupId, currency, money, signed, mutationOptions } = useSavings()
  const person = useParticipantField()
  const [valueText, setValueText] = useState('')
  const [date, setDate] = useState(todayInputValue)
  const [note, setNote] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const add = trpc.groups.savings.addValuation.useMutation(mutationOptions)

  const parsed = Number(valueText.trim().replace(',', '.'))
  const value =
    valueText.trim() && Number.isFinite(parsed) && parsed >= 0
      ? amountAsMinorUnits(parsed, currency)
      : null
  const expected = expectedAt(data.movements, date)
  const pending = pendingUpTo(data.movements, date)

  return (
    <FormDialog
      title={t('title')}
      description={t('description')}
      pending={add.isPending}
      problem={problem}
      onClose={onClose}
      onSubmit={() => {
        if (value === null) return setProblem(t('invalidValue'))
        add.mutate(
          {
            groupId,
            fundId: data.fund.id,
            value,
            valuedAt: new Date(date),
            recordedById: person.participantId,
            note: note.trim() || undefined,
          },
          { onSuccess: onClose },
        )
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={`${t('value')} (${currency.symbol})`}
          value={valueText}
          onChange={setValueText}
          inputMode="decimal"
          autoFocus
        />
        <Field
          label={t('date')}
          value={date}
          onChange={setDate}
          type="date"
          required
        />
      </div>
      <SelectField
        label={t('who')}
        value={person.participantId}
        onChange={person.setParticipantId}
        options={person.options}
      />
      <Field label={t('note')} value={note} onChange={setNote} />
      <div className="rounded-md bg-muted p-3 text-sm">
        <p>{t('expected', { amount: money(expected) })}</p>
        {value !== null && (
          <p className={`font-medium ${gainColor(value - expected)}`}>
            {t('gain', { amount: signed(value - expected) })}
          </p>
        )}
      </div>
      {pending.length > 0 && (
        <p role="alert" className="text-sm text-amber-700">
          {t('pendingWarning', { count: pending.length })}
        </p>
      )}
    </FormDialog>
  )
}
