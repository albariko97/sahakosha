'use client'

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
import { BudgetCategory } from '@/lib/budget'
import { Currency } from '@/lib/currency'
import { amountAsMinorUnits, formatAmountAsDecimal } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { Loader2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { FormEvent, useState } from 'react'
import { formatMonth } from './month-selector'

type Props = {
  groupId: string
  month: string
  currency: Currency
  participantId?: string
  /** The category being edited; `null` to pick one (adding a new budget). */
  category: BudgetCategory | null
  /** Current monthly budget in minor units (0 when none). */
  currentBudget: number
  onClose: () => void
}

/**
 * Sets a category's monthly budget from the selected month onwards. Mounted
 * only while open, so its fields always start from the current values.
 */
export function BudgetEditDialog({
  groupId,
  month,
  currency,
  participantId,
  category,
  currentBudget,
  onClose,
}: Props) {
  const t = useTranslations('Budget')
  const tCategories = useTranslations('Categories')
  const locale = useLocale()
  const { toast } = useToast()
  const utils = trpc.useUtils()
  const { data: categoriesData } = trpc.categories.list.useQuery(undefined, {
    enabled: category === null,
  })

  const [categoryId, setCategoryId] = useState<number | null>(
    category?.id ?? null,
  )
  const [amountText, setAmountText] = useState(
    currentBudget > 0 ? formatAmountAsDecimal(currentBudget, currency) : '',
  )
  const [problem, setProblem] = useState<string | null>(null)

  const set = trpc.groups.budget.set.useMutation({
    onSuccess: async () => {
      await utils.groups.budget.invalidate()
      onClose()
    },
    onError: () =>
      toast({ description: t('saveError'), variant: 'destructive' }),
  })

  const save = (amount: number) => {
    if (categoryId === null) return
    set.mutate({ groupId, categoryId, month, amount, participantId })
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const value = Number(amountText.replace(',', '.'))
    if (categoryId === null) return setProblem(t('chooseCategory'))
    if (!amountText.trim() || !Number.isFinite(value) || value <= 0)
      return setProblem(t('invalidAmount'))
    setProblem(null)
    save(amountAsMinorUnits(value, currency))
  }

  const categoryName = (c: BudgetCategory) =>
    tCategories(`${c.grouping}.${c.name}`)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>
              {category ? categoryName(category) : t('addBudget')}
            </DialogTitle>
            <DialogDescription>
              {t('appliesFrom', { month: formatMonth(month, locale) })}
            </DialogDescription>
          </DialogHeader>

          {category === null && (
            <div className="flex flex-col gap-2">
              <Label>{t('category')}</Label>
              <Select
                value={categoryId === null ? undefined : String(categoryId)}
                onValueChange={(value) => setCategoryId(Number(value))}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('chooseCategory')} />
                </SelectTrigger>
                <SelectContent>
                  {categoriesData?.categories.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {categoryName(c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="budget-amount">{t('monthlyAmount')}</Label>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">{currency.symbol}</span>
              <Input
                id="budget-amount"
                inputMode="decimal"
                autoFocus
                value={amountText}
                onChange={(event) => setAmountText(event.target.value)}
              />
            </div>
          </div>

          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}

          <DialogFooter className="gap-2 sm:justify-between">
            {currentBudget > 0 ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                disabled={set.isPending}
                onClick={() => save(0)}
              >
                {t('removeBudget')}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={set.isPending}>
                {set.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {t('save')}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
