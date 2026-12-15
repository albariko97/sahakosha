'use client'

import { useCurrentGroup } from '@/app/groups/[groupId]/current-group-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/components/ui/use-toast'
import { Currency } from '@/lib/currency'
import { formatCurrency, formatDateOnly } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { ChevronDown, Pencil, Trash2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { LoanDialog, LoanItem } from './loan-dialog'
import { RepaymentDialog } from './repayment-dialog'

export function LoanCard({
  loan,
  currency,
  participantId,
}: {
  loan: LoanItem
  currency: Currency
  participantId?: string
}) {
  const { group, groupId } = useCurrentGroup()
  const t = useTranslations('Loans.Card')
  const locale = useLocale()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const [expanded, setExpanded] = useState(false)
  const [dialog, setDialog] = useState<'edit' | 'repay' | 'delete' | null>(null)

  const options = {
    onSuccess: () => utils.groups.loans.invalidate(),
    onError: () =>
      toast({ description: t('error'), variant: 'destructive' as const }),
  }
  const remove = trpc.groups.loans.delete.useMutation(options)
  const removeRepayment = trpc.groups.loans.deleteRepayment.useMutation(options)

  const nameOf = (id: string) =>
    group?.participants.find((p) => p.id === id)?.name ?? '?'
  const money = (amount: number) => formatCurrency(currency, amount, locale)
  const day = (date: Date) =>
    formatDateOnly(date, locale, { dateStyle: 'medium' })
  const progress = Math.min(loan.repaid / loan.amount, 1) * 100

  return (
    <Card className="mb-3" data-testid="loan-card">
      <CardContent className="flex flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-medium">
              {t('sentence', {
                lender: nameOf(loan.lenderId),
                borrower: nameOf(loan.borrowerId),
                amount: money(loan.amount),
              })}
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {loan.title} · {day(loan.date)}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('details')}
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
            />
          </Button>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-emerald-600"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">
            {loan.status === 'paid'
              ? t('paid')
              : t('progress', {
                  repaid: money(loan.repaid),
                  remaining: money(loan.remaining),
                })}
          </span>
          {loan.status === 'open' && (
            <Button size="sm" onClick={() => setDialog('repay')}>
              {t('addRepayment')}
            </Button>
          )}
        </div>

        {expanded && (
          <div className="border-t pt-2">
            {loan.repayments.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('noRepayments')}
              </p>
            ) : (
              <ul className="divide-y">
                {loan.repayments.map((repayment) => (
                  <li
                    key={repayment.id}
                    className="flex items-center justify-between gap-2 py-1 text-sm"
                  >
                    <span>{day(repayment.expenseDate)}</span>
                    <span className="ml-auto tabular-nums">
                      {money(repayment.amount)}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('deleteRepayment')}
                      disabled={removeRepayment.isPending}
                      onClick={() =>
                        removeRepayment.mutate({
                          groupId,
                          participantId,
                          repaymentId: repayment.id,
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDialog('edit')}
              >
                <Pencil className="mr-1 h-4 w-4" />
                {t('edit')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-destructive"
                onClick={() => setDialog('delete')}
              >
                <Trash2 className="mr-1 h-4 w-4" />
                {t('delete')}
              </Button>
            </div>
          </div>
        )}
      </CardContent>

      {dialog === 'edit' && (
        <LoanDialog
          currency={currency}
          loan={loan}
          participantId={participantId}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'repay' && (
        <RepaymentDialog
          currency={currency}
          loan={loan}
          participantId={participantId}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'delete' && (
        <Dialog open onOpenChange={(open) => !open && setDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('deleteTitle')}</DialogTitle>
              <DialogDescription>{t('deleteDescription')}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setDialog(null)}>
                {t('cancel')}
              </Button>
              <Button
                variant="destructive"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate(
                    { groupId, participantId, loanId: loan.id },
                    { onSuccess: () => setDialog(null) },
                  )
                }
              >
                {t('delete')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  )
}
