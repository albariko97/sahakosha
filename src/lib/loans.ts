/**
 * Personal loans between two participants of a group. Stored as `Expense` rows
 * (`loanKind`), but kept apart from shared expenses: a loan is a debt of the
 * borrower to the lender, paid back by repayments tied to that loan.
 */

export type Loan = {
  id: string
  lenderId: string
  borrowerId: string
  amount: number
  repayments: { amount: number }[]
}

export type LoanStatus = 'open' | 'paid'

export type LoanSummary<T extends Loan = Loan> = T & {
  repaid: number
  remaining: number
  status: LoanStatus
}

export type LoanDebt = { from: string; to: string; amount: number }

export function summarizeLoans<T extends Loan>(loans: T[]): LoanSummary<T>[] {
  return loans.map((loan) => {
    const repaid = loan.repayments.reduce((sum, r) => sum + r.amount, 0)
    const remaining = Math.max(loan.amount - repaid, 0)
    return {
      ...loan,
      repaid,
      remaining,
      status: remaining === 0 ? 'paid' : 'open',
    }
  })
}

/**
 * What is still owed between each pair of participants, netting loans made in
 * both directions. Pairs that net to zero are left out.
 */
export function getLoanDebts(
  summaries: Pick<LoanSummary, 'lenderId' | 'borrowerId' | 'remaining'>[],
): LoanDebt[] {
  const pairs = new Map<string, { a: string; b: string; aOwesB: number }>()
  for (const { lenderId, borrowerId, remaining } of summaries) {
    const [a, b] = [lenderId, borrowerId].sort()
    const key = `${a} ${b}`
    const pair = pairs.get(key) ?? { a, b, aOwesB: 0 }
    pair.aOwesB += borrowerId === a ? remaining : -remaining
    pairs.set(key, pair)
  }
  return [...pairs.values()]
    .filter(({ aOwesB }) => aOwesB !== 0)
    .map(({ a, b, aOwesB }) =>
      aOwesB > 0
        ? { from: a, to: b, amount: aOwesB }
        : { from: b, to: a, amount: -aOwesB },
    )
    .sort((x, y) => y.amount - x.amount)
}
