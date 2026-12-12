/**
 * Monthly category budgets and the "monthly closing" that compares them with
 * what was actually spent. Pure functions: loading expenses and budget rows is
 * the caller's job.
 *
 * Budgets are a history of rows `{ categoryId, effectiveFrom, amount }`. The
 * budget of a category for a month is the row with the latest `effectiveFrom`
 * that is not after that month, so changing a budget never rewrites a month
 * that was already closed. An amount of 0 means "no budget from then on".
 */

/** From this share of the budget spent, a category is flagged as a warning. */
export const BUDGET_WARNING_RATIO = 0.8

export const MONTH_KEY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

export type BudgetRow = {
  categoryId: number
  /** `YYYY-MM` */
  effectiveFrom: string
  /** Minor units of the group's currency */
  amount: number
}

export type BudgetCategory = { id: number; grouping: string; name: string }

export type BudgetExpense = {
  amount: number
  category: BudgetCategory | null
  expenseDate: Date
  isReimbursement: boolean
}

export type BudgetStatus = 'ok' | 'warning' | 'over' | 'unbudgeted'

export type BudgetLine = {
  categoryId: number
  grouping: string
  name: string
  /** 0 when the category has no budget this month */
  budget: number
  spent: number
  /** `budget - spent`; negative when over budget */
  remaining: number
  /** `spent / budget`, or `null` without a budget */
  ratio: number | null
  status: BudgetStatus
}

export type MonthlyBudgetClosing = {
  month: string
  /** Categories that have a budget this month */
  lines: BudgetLine[]
  /** Categories with spending this month but no budget */
  unbudgeted: BudgetLine[]
  totals: {
    budget: number
    /** Spent in the categories that have a budget */
    spent: number
    remaining: number
    ratio: number | null
    status: Exclude<BudgetStatus, 'unbudgeted'> | null
    unbudgetedSpent: number
  }
}

export function isMonthKey(value: string) {
  return MONTH_KEY_PATTERN.test(value)
}

export function getMonthKey(date: Date) {
  return date.toISOString().slice(0, 7)
}

/** Shifts a `YYYY-MM` key by a number of months (negative goes back). */
export function addMonths(month: string, delta: number) {
  const [year, monthNumber] = month.split('-').map(Number)
  const index = year * 12 + (monthNumber - 1) + delta
  const newYear = Math.floor(index / 12)
  const newMonth = (index % 12) + 1
  return `${String(newYear).padStart(4, '0')}-${String(newMonth).padStart(2, '0')}`
}

/** First and last day (`YYYY-MM-DD`) of a `YYYY-MM` month. */
export function getMonthRange(month: string) {
  const [year, monthNumber] = month.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, '0')}`,
  }
}

/** The budget in force for each category in `month` (categories without one are left out). */
export function resolveBudgets(rows: BudgetRow[], month: string) {
  const latest = new Map<number, BudgetRow>()
  for (const row of rows) {
    if (row.effectiveFrom > month) continue
    const current = latest.get(row.categoryId)
    if (!current || row.effectiveFrom > current.effectiveFrom) {
      latest.set(row.categoryId, row)
    }
  }
  const budgets = new Map<number, number>()
  for (const [categoryId, row] of latest) {
    if (row.amount > 0) budgets.set(categoryId, row.amount)
  }
  return budgets
}

function getStatus(ratio: number): Exclude<BudgetStatus, 'unbudgeted'> {
  if (ratio > 1) return 'over'
  if (ratio >= BUDGET_WARNING_RATIO) return 'warning'
  return 'ok'
}

/**
 * Compares the spending of `month` with the budgets in force that month.
 * Spending follows the same rules as the stats page (see
 * `getSpendingByCategory`): reimbursements are left out and an expense without
 * a category counts as category 0, "General".
 *
 * `categories` supplies the names of categories that have a budget but no
 * spending, which would otherwise be unknown.
 */
export function getMonthlyBudgetClosing(
  expenses: BudgetExpense[],
  rows: BudgetRow[],
  month: string,
  categories: BudgetCategory[],
): MonthlyBudgetClosing {
  const budgets = resolveBudgets(rows, month)

  const spentByCategory = new Map<number, number>()
  const knownCategories = new Map<number, BudgetCategory>(
    categories.map((category) => [category.id, category]),
  )
  for (const expense of expenses) {
    if (expense.isReimbursement || getMonthKey(expense.expenseDate) !== month)
      continue
    const categoryId = expense.category?.id ?? 0
    spentByCategory.set(
      categoryId,
      (spentByCategory.get(categoryId) ?? 0) + expense.amount,
    )
    if (expense.category) knownCategories.set(categoryId, expense.category)
  }

  const toLine = (categoryId: number, budget: number): BudgetLine => {
    const category = knownCategories.get(categoryId)
    const spent = spentByCategory.get(categoryId) ?? 0
    const ratio = budget > 0 ? spent / budget : null
    return {
      categoryId,
      grouping: category?.grouping ?? 'Uncategorized',
      name: category?.name ?? 'General',
      budget,
      spent,
      remaining: budget - spent,
      ratio,
      status: ratio === null ? 'unbudgeted' : getStatus(ratio),
    }
  }

  const lines = [...budgets]
    .map(([categoryId, budget]) => toLine(categoryId, budget))
    .sort(
      (a, b) => (b.ratio ?? 0) - (a.ratio ?? 0) || a.categoryId - b.categoryId,
    )

  const unbudgeted = [...spentByCategory]
    .filter(([categoryId, spent]) => !budgets.has(categoryId) && spent !== 0)
    .map(([categoryId]) => toLine(categoryId, 0))
    .sort((a, b) => b.spent - a.spent)

  const budget = lines.reduce((sum, line) => sum + line.budget, 0)
  const spent = lines.reduce((sum, line) => sum + line.spent, 0)
  const ratio = budget > 0 ? spent / budget : null

  return {
    month,
    lines,
    unbudgeted,
    totals: {
      budget,
      spent,
      remaining: budget - spent,
      ratio,
      status: ratio === null ? null : getStatus(ratio),
      unbudgetedSpent: unbudgeted.reduce((sum, line) => sum + line.spent, 0),
    },
  }
}
