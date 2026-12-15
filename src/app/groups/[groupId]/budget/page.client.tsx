'use client'

import { useCurrentGroup } from '@/app/groups/[groupId]/current-group-context'
import { CategoryIcon } from '@/app/groups/[groupId]/expenses/category-icon'
import { ExpensesDialog } from '@/app/groups/[groupId]/stats/expenses-dialog'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { BudgetLine, getMonthRange, MonthlyBudgetClosing } from '@/lib/budget'
import { Currency } from '@/lib/currency'
import { useActiveUser } from '@/lib/hooks'
import { formatCurrency, getCurrencyFromGroup } from '@/lib/utils'
import { trpc } from '@/trpc/client'
import { ChevronRight, Pencil, Plus } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { BudgetBar, statusTextColor } from './budget-bar'
import { BudgetEditDialog } from './budget-edit-dialog'
import { MonthSelector } from './month-selector'

function currentMonthKey() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function BudgetPageClient() {
  const t = useTranslations('Budget')
  const { groupId, group } = useCurrentGroup()
  const activeUser = useActiveUser(groupId)
  const participantId =
    activeUser && activeUser !== 'None' ? activeUser : undefined

  const [currentMonth] = useState(currentMonthKey)
  const [month, setMonth] = useState(currentMonth)
  const currency = group ? getCurrencyFromGroup(group) : undefined

  const { data, isLoading } = trpc.groups.budget.closing.useQuery({
    groupId,
    month,
  })
  const closing = data?.closing

  // `undefined`: closed. `null`: picking a category to add. Otherwise editing.
  const [editing, setEditing] = useState<BudgetLine | null | undefined>(
    undefined,
  )
  const [selected, setSelected] = useState<BudgetLine | null>(null)

  return (
    <>
      <MonthSelector
        month={month}
        currentMonth={currentMonth}
        onChange={setMonth}
      />

      {!closing || !currency || isLoading ? (
        <Card className="mb-4">
          <CardContent className="flex flex-col gap-4 pt-6">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : (
        <>
          <Summary closing={closing} currency={currency} />

          <Card className="mb-4">
            <CardHeader className="flex-col items-start gap-3 space-y-0 sm:flex-row sm:justify-between">
              <div className="space-y-1.5">
                <CardTitle>{t('Categories.title')}</CardTitle>
                <CardDescription>{t('Categories.description')}</CardDescription>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setEditing(null)}
              >
                <Plus className="mr-1 h-4 w-4" />
                {t('addBudget')}
              </Button>
            </CardHeader>
            <CardContent>
              {closing.lines.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('empty')}</p>
              ) : (
                <div className="flex flex-col gap-4">
                  {closing.lines.map((line) => (
                    <BudgetRow
                      key={line.categoryId}
                      line={line}
                      currency={currency}
                      onOpen={() => setSelected(line)}
                      onEdit={() => setEditing(line)}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {closing.unbudgeted.length > 0 && (
            <Card className="mb-4">
              <CardHeader>
                <CardTitle>{t('Unbudgeted.title')}</CardTitle>
                <CardDescription>{t('Unbudgeted.description')}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {closing.unbudgeted.map((line) => (
                  <BudgetRow
                    key={line.categoryId}
                    line={line}
                    currency={currency}
                    onOpen={() => setSelected(line)}
                    onEdit={() => setEditing(line)}
                  />
                ))}
              </CardContent>
            </Card>
          )}

          {currency && editing !== undefined && (
            <BudgetEditDialog
              groupId={groupId}
              month={month}
              currency={currency}
              participantId={participantId}
              category={
                editing && {
                  id: editing.categoryId,
                  grouping: editing.grouping,
                  name: editing.name,
                }
              }
              currentBudget={editing?.budget ?? 0}
              onClose={() => setEditing(undefined)}
            />
          )}

          <CategoryExpensesDialog
            groupId={groupId}
            month={month}
            currency={currency}
            line={selected}
            onClose={() => setSelected(null)}
          />
        </>
      )}
    </>
  )
}

function Summary({
  closing,
  currency,
}: {
  closing: MonthlyBudgetClosing
  currency: Currency
}) {
  const t = useTranslations('Budget.Summary')
  const locale = useLocale()
  const { totals } = closing
  const over = totals.remaining < 0

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {totals.ratio === null ? (
          <p className="text-sm text-muted-foreground">{t('noBudget')}</p>
        ) : (
          <>
            <BudgetBar ratio={totals.ratio} status={totals.status ?? 'ok'} />
            <div className="grid grid-cols-3 gap-2 text-sm">
              <Figure
                label={t('budget')}
                value={formatCurrency(currency, totals.budget, locale)}
              />
              <Figure
                label={t('spent')}
                value={formatCurrency(currency, totals.spent, locale)}
              />
              <Figure
                label={over ? t('over') : t('remaining')}
                value={formatCurrency(
                  currency,
                  Math.abs(totals.remaining),
                  locale,
                )}
                className={statusTextColor[totals.status ?? 'ok']}
              />
            </div>
          </>
        )}
        {totals.unbudgetedSpent !== 0 && (
          <p className="text-xs text-muted-foreground">
            {t('unbudgeted', {
              amount: formatCurrency(currency, totals.unbudgetedSpent, locale),
            })}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function Figure({
  label,
  value,
  className,
}: {
  label: string
  value: string
  className?: string
}) {
  return (
    <div className="flex flex-col">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={`font-semibold tabular-nums ${className ?? ''}`}>
        {value}
      </span>
    </div>
  )
}

function BudgetRow({
  line,
  currency,
  onOpen,
  onEdit,
}: {
  line: BudgetLine
  currency: Currency
  onOpen: () => void
  onEdit: () => void
}) {
  const locale = useLocale()
  const t = useTranslations('Budget')
  const tCategories = useTranslations('Categories')
  const name = tCategories(`${line.grouping}.${line.name}`)
  const budgeted = line.status !== 'unbudgeted'

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onOpen}
        aria-label={t('showExpenses', { category: name })}
        className="group -mx-2 flex min-w-0 flex-1 cursor-pointer flex-col gap-1.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center justify-between gap-2 text-sm">
          <div className="flex min-w-0 items-center gap-2">
            <CategoryIcon
              category={{
                id: line.categoryId,
                grouping: line.grouping,
                name: line.name,
              }}
              className="h-4 w-4 shrink-0 text-muted-foreground"
            />
            <span className="truncate">{name}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span className="tabular-nums text-muted-foreground">
              {budgeted
                ? `${formatCurrency(currency, line.spent, locale)} / ${formatCurrency(currency, line.budget, locale)}`
                : formatCurrency(currency, line.spent, locale)}
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground/50 transition-colors group-hover:text-muted-foreground" />
          </div>
        </div>
        {budgeted && (
          <>
            <BudgetBar ratio={line.ratio} status={line.status} />
            <span className={`text-xs ${statusTextColor[line.status]}`}>
              {line.remaining < 0
                ? t('overBy', {
                    amount: formatCurrency(currency, -line.remaining, locale),
                  })
                : t('left', {
                    amount: formatCurrency(currency, line.remaining, locale),
                  })}
            </span>
          </>
        )}
      </button>
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0"
        aria-label={t(budgeted ? 'editBudget' : 'setBudget', {
          category: name,
        })}
        onClick={onEdit}
      >
        {budgeted ? (
          <Pencil className="h-4 w-4" />
        ) : (
          <Plus className="h-4 w-4" />
        )}
      </Button>
    </div>
  )
}

function CategoryExpensesDialog({
  groupId,
  month,
  currency,
  line,
  onClose,
}: {
  groupId: string
  month: string
  currency?: Currency
  line: BudgetLine | null
  onClose: () => void
}) {
  const t = useTranslations('Budget')
  const tCategories = useTranslations('Categories')
  const { from, to } = getMonthRange(month)
  const { data, isLoading } = trpc.groups.stats.categoryExpenses.useQuery(
    { groupId, categoryId: line?.categoryId ?? 0, from, to },
    { enabled: line !== null },
  )

  if (!currency) return null
  return (
    <ExpensesDialog
      open={line !== null}
      onClose={onClose}
      groupId={groupId}
      currency={currency}
      title={line && tCategories(`${line.grouping}.${line.name}`)}
      description={t('detailsDescription')}
      emptyText={t('detailsEmpty')}
      expenses={data?.expenses}
      isLoading={isLoading}
    />
  )
}
