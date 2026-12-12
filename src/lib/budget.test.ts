import {
  addMonths,
  BudgetCategory,
  BudgetExpense,
  BudgetRow,
  getMonthlyBudgetClosing,
  getMonthRange,
  isMonthKey,
  resolveBudgets,
} from './budget'
import { getSpendingByCategory } from './totals'

const food: BudgetCategory = {
  id: 8,
  grouping: 'Food and Drink',
  name: 'Groceries',
}
const transport: BudgetCategory = {
  id: 20,
  grouping: 'Transportation',
  name: 'Taxi',
}
const categories = [
  food,
  transport,
  { id: 0, grouping: 'Uncategorized', name: 'General' },
]

const expense = (
  amount: number,
  date: string,
  category: BudgetCategory | null = food,
  isReimbursement = false,
): BudgetExpense => ({
  amount,
  category,
  expenseDate: new Date(`${date}T00:00:00.000Z`),
  isReimbursement,
})

describe('resolveBudgets', () => {
  const rows: BudgetRow[] = [
    { categoryId: 8, effectiveFrom: '2026-01', amount: 30000 },
    { categoryId: 8, effectiveFrom: '2026-04', amount: 40000 },
    { categoryId: 20, effectiveFrom: '2026-02', amount: 10000 },
    { categoryId: 20, effectiveFrom: '2026-06', amount: 0 },
  ]

  it('uses the latest row that is not after the month', () => {
    expect(resolveBudgets(rows, '2026-03').get(8)).toBe(30000)
    expect(resolveBudgets(rows, '2026-04').get(8)).toBe(40000)
    expect(resolveBudgets(rows, '2027-01').get(8)).toBe(40000)
  })

  it('has no budget before the first row', () => {
    expect(resolveBudgets(rows, '2025-12').size).toBe(0)
    expect(resolveBudgets(rows, '2026-01').has(20)).toBe(false)
  })

  it('treats an amount of 0 as removing the budget from that month on', () => {
    expect(resolveBudgets(rows, '2026-05').get(20)).toBe(10000)
    expect(resolveBudgets(rows, '2026-06').has(20)).toBe(false)
  })

  it('does not depend on the order of the rows', () => {
    expect(resolveBudgets([...rows].reverse(), '2026-04').get(8)).toBe(40000)
  })
})

describe('getMonthlyBudgetClosing', () => {
  const rows: BudgetRow[] = [
    { categoryId: 8, effectiveFrom: '2026-01', amount: 10000 },
    { categoryId: 20, effectiveFrom: '2026-01', amount: 5000 },
  ]

  it('compares the month spending with each budget', () => {
    const closing = getMonthlyBudgetClosing(
      [
        expense(6000, '2026-03-05'),
        expense(2000, '2026-03-20'),
        expense(1000, '2026-03-10', transport),
        expense(9999, '2026-04-01'), // another month
      ],
      rows,
      '2026-03',
      categories,
    )

    expect(
      closing.lines.map((l) => [l.categoryId, l.spent, l.remaining]),
    ).toEqual([
      [8, 8000, 2000],
      [20, 1000, 4000],
    ])
    expect(closing.totals).toMatchObject({
      budget: 15000,
      spent: 9000,
      remaining: 6000,
      unbudgetedSpent: 0,
    })
  })

  it('flags warning from 80% and over only above 100%', () => {
    const status = (spent: number) =>
      getMonthlyBudgetClosing(
        [expense(spent, '2026-03-05')],
        rows,
        '2026-03',
        categories,
      ).lines.find((l) => l.categoryId === 8)!.status

    expect(status(7999)).toBe('ok')
    expect(status(8000)).toBe('warning')
    expect(status(10000)).toBe('warning')
    expect(status(10001)).toBe('over')
  })

  it('lists categories that have a budget but no spending, at 0%', () => {
    const closing = getMonthlyBudgetClosing([], rows, '2026-03', categories)
    expect(closing.lines).toHaveLength(2)
    expect(closing.lines.every((l) => l.spent === 0 && l.status === 'ok')).toBe(
      true,
    )
    expect(closing.totals.status).toBe('ok')
  })

  it('reports spending in categories without a budget separately', () => {
    const closing = getMonthlyBudgetClosing(
      [expense(3000, '2026-03-05', null), expense(500, '2026-03-06', null)],
      rows,
      '2026-03',
      categories,
    )
    expect(closing.unbudgeted).toEqual([
      expect.objectContaining({
        categoryId: 0,
        name: 'General',
        spent: 3500,
        status: 'unbudgeted',
      }),
    ])
    expect(closing.totals.unbudgetedSpent).toBe(3500)
    expect(closing.totals.spent).toBe(0)
  })

  it('ignores reimbursements', () => {
    const closing = getMonthlyBudgetClosing(
      [expense(4000, '2026-03-05'), expense(-4000, '2026-03-06', food, true)],
      rows,
      '2026-03',
      categories,
    )
    expect(closing.lines.find((l) => l.categoryId === 8)!.spent).toBe(4000)
  })

  it('uses the budget that applied in that month, not the current one', () => {
    const history: BudgetRow[] = [
      { categoryId: 8, effectiveFrom: '2026-01', amount: 10000 },
      { categoryId: 8, effectiveFrom: '2026-03', amount: 20000 },
    ]
    const expenses = [
      expense(15000, '2026-02-10'),
      expense(17000, '2026-03-10'),
    ]
    const feb = getMonthlyBudgetClosing(
      expenses,
      history,
      '2026-02',
      categories,
    )
    const mar = getMonthlyBudgetClosing(
      expenses,
      history,
      '2026-03',
      categories,
    )
    expect(feb.lines[0]).toMatchObject({ budget: 10000, status: 'over' })
    expect(mar.lines[0]).toMatchObject({ budget: 20000, status: 'warning' })
  })

  it('has no totals status when nothing is budgeted', () => {
    const closing = getMonthlyBudgetClosing(
      [expense(100, '2026-03-05')],
      [],
      '2026-03',
      categories,
    )
    expect(closing.totals.status).toBeNull()
    expect(closing.totals.ratio).toBeNull()
  })

  it('spends the same per category as the stats page', () => {
    const expenses = [
      expense(6000, '2026-03-05'),
      expense(1500, '2026-03-12', transport),
      expense(700, '2026-03-14', null),
      expense(-300, '2026-03-15', food, true),
    ]
    const closing = getMonthlyBudgetClosing(
      expenses,
      rows,
      '2026-03',
      categories,
    )
    const fromClosing = new Map(
      [...closing.lines, ...closing.unbudgeted].map((l) => [
        l.categoryId,
        l.spent,
      ]),
    )
    const stats = getSpendingByCategory(
      expenses.map((e) => ({ ...e, id: '', title: '' })) as never,
    )
    for (const { categoryId, total } of stats) {
      expect(fromClosing.get(categoryId)).toBe(total)
    }
  })
})

describe('month helpers', () => {
  it('validates month keys', () => {
    expect(isMonthKey('2026-03')).toBe(true)
    expect(isMonthKey('2026-13')).toBe(false)
    expect(isMonthKey('2026-3')).toBe(false)
    expect(isMonthKey('2026-03-01')).toBe(false)
  })

  it('moves between months across year boundaries', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-03', 0)).toBe('2026-03')
  })

  it('gives the first and last day of a month', () => {
    expect(getMonthRange('2026-02')).toEqual({
      from: '2026-02-01',
      to: '2026-02-28',
    })
    expect(getMonthRange('2028-02')).toEqual({
      from: '2028-02-01',
      to: '2028-02-29',
    })
    expect(getMonthRange('2026-12')).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    })
  })
})
