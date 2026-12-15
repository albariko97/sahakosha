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
import { Currency } from '@/lib/currency'
import {
  amountAsMinorUnits,
  formatAmountAsDecimal,
  formatCurrency,
} from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { Loader2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { FormEvent, useState } from 'react'
import { LoanItem } from './loan-dialog'
import { parseAmount, todayInputValue } from './utils'

export function RepaymentDialog({
  currency,
  loan,
  participantId,
  onClose,
}: {
  currency: Currency
  loan: LoanItem
  participantId?: string
  onClose: () => void
}) {
  const { groupId } = useCurrentGroup()
  const t = useTranslations('Loans.Repayment')
  const locale = useLocale()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  // Paying the whole balance is the most common case.
  const [amountText, setAmountText] = useState(() =>
    formatAmountAsDecimal(loan.remaining, currency),
  )
  const [date, setDate] = useState(todayInputValue)
  const [problem, setProblem] = useState<string | null>(null)

  const add = trpc.groups.loans.addRepayment.useMutation({
    onSuccess: async () => {
      await utils.groups.loans.invalidate()
      onClose()
    },
    onError: (error) => {
      if (error.message === 'AMOUNT_ABOVE_REMAINING')
        return setProblem(t('tooMuch'))
      toast({ description: t('saveError'), variant: 'destructive' })
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const value = parseAmount(amountText)
    if (value === null) return setProblem(t('invalidAmount'))
    const amount = amountAsMinorUnits(value, currency)
    if (amount > loan.remaining) return setProblem(t('tooMuch'))
    setProblem(null)
    add.mutate({
      groupId,
      participantId,
      loanId: loan.id,
      amount,
      date: new Date(date),
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>
              {t('description', {
                concept: loan.title,
                remaining: formatCurrency(currency, loan.remaining, locale),
              })}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="repayment-amount">
                {t('amount')} ({currency.symbol})
              </Label>
              <Input
                id="repayment-amount"
                inputMode="decimal"
                autoFocus
                value={amountText}
                onChange={(event) => setAmountText(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="repayment-date">{t('date')}</Label>
              <Input
                id="repayment-date"
                type="date"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </div>
          </div>
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={add.isPending}>
              {add.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
