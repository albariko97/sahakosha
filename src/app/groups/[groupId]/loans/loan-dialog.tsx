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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/components/ui/use-toast'
import { Currency } from '@/lib/currency'
import {
  amountAsMinorUnits,
  formatAmountAsDecimal,
  formatCurrency,
} from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { AppRouterOutput } from '@/trpc/routers/_app'
import { Loader2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { FormEvent, useState } from 'react'
import { parseAmount, todayInputValue } from './utils'

export type LoanItem =
  AppRouterOutput['groups']['loans']['list']['loans'][number]

/** Creates a loan, or edits one when `loan` is given. */
export function LoanDialog({
  currency,
  loan,
  participantId,
  onClose,
}: {
  currency: Currency
  loan?: LoanItem
  participantId?: string
  onClose: () => void
}) {
  const { group, groupId } = useCurrentGroup()
  const t = useTranslations('Loans.Form')
  const locale = useLocale()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const participants = group?.participants ?? []

  const [lenderId, setLenderId] = useState(
    loan?.lenderId ?? participants[0]?.id ?? '',
  )
  const [borrowerId, setBorrowerId] = useState(
    loan?.borrowerId ?? participants[1]?.id ?? '',
  )
  const [amountText, setAmountText] = useState(
    loan ? formatAmountAsDecimal(loan.amount, currency) : '',
  )
  const [title, setTitle] = useState(loan?.title ?? '')
  const [date, setDate] = useState(
    loan ? loan.date.toISOString().slice(0, 10) : todayInputValue,
  )
  const [problem, setProblem] = useState<string | null>(null)

  const options = {
    onSuccess: async () => {
      await utils.groups.loans.invalidate()
      onClose()
    },
    onError: (error: { message: string }) => {
      if (error.message === 'AMOUNT_BELOW_REPAID')
        return setProblem(t('belowRepaid'))
      toast({ description: t('saveError'), variant: 'destructive' })
    },
  }
  const create = trpc.groups.loans.create.useMutation(options)
  const update = trpc.groups.loans.update.useMutation(options)
  const pending = create.isPending || update.isPending
  // With repayments recorded, changing who is who would rewrite history.
  const peopleLocked = !!loan && loan.repayments.length > 0

  const value = parseAmount(amountText)
  const nameOf = (id: string) =>
    participants.find((p) => p.id === id)?.name ?? ''

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (lenderId === borrowerId) return setProblem(t('samePerson'))
    if (value === null) return setProblem(t('invalidAmount'))
    if (title.trim().length < 2) return setProblem(t('titleRequired'))
    setProblem(null)
    const fields = {
      groupId,
      participantId,
      lenderId,
      borrowerId,
      title: title.trim(),
      date: new Date(date),
      amount: amountAsMinorUnits(value, currency),
    }
    if (loan) {
      update.mutate({
        ...fields,
        loanId: loan.id,
        notes: loan.notes ?? undefined,
      })
    } else {
      create.mutate(fields)
    }
  }

  const personSelect = (
    label: string,
    selected: string,
    onChange: (id: string) => void,
  ) => (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <Select value={selected} onValueChange={onChange} disabled={peopleLocked}>
        <SelectTrigger aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {participants.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{loan ? t('editTitle') : t('newTitle')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-3">
            {personSelect(t('lender'), lenderId, setLenderId)}
            {personSelect(t('borrower'), borrowerId, setBorrowerId)}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="loan-amount">
                {t('amount')} ({currency.symbol})
              </Label>
              <Input
                id="loan-amount"
                inputMode="decimal"
                autoFocus
                value={amountText}
                onChange={(event) => setAmountText(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="loan-date">{t('date')}</Label>
              <Input
                id="loan-date"
                type="date"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="loan-title">{t('concept')}</Label>
            <Input
              id="loan-title"
              maxLength={100}
              placeholder={t('conceptPlaceholder')}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>

          {value !== null && lenderId !== borrowerId && (
            <p className="rounded-md bg-muted p-3 text-sm">
              {t('sentence', {
                lender: nameOf(lenderId),
                borrower: nameOf(borrowerId),
                amount: formatCurrency(
                  currency,
                  amountAsMinorUnits(value, currency),
                  locale,
                ),
              })}
            </p>
          )}

          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
