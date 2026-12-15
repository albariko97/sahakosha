import { getLoanDebts, summarizeLoans } from './loans'

const loan = (
  lenderId: string,
  borrowerId: string,
  amount: number,
  ...payments: number[]
) => ({
  id: `${lenderId}${borrowerId}${amount}`,
  lenderId,
  borrowerId,
  amount,
  repayments: payments.map((p) => ({ amount: p })),
})

describe('summarizeLoans', () => {
  it('tracks partial repayments', () => {
    expect(
      summarizeLoans([loan('juan', 'vale', 1000, 250, 250)])[0],
    ).toMatchObject({ repaid: 500, remaining: 500, status: 'open' })
  })

  it('marks a fully repaid loan as paid', () => {
    expect(summarizeLoans([loan('juan', 'vale', 1000, 1000)])[0]).toMatchObject(
      {
        remaining: 0,
        status: 'paid',
      },
    )
  })
})

describe('getLoanDebts', () => {
  it('says who owes whom', () => {
    const debts = getLoanDebts(
      summarizeLoans([loan('juan', 'vale', 1000, 400)]),
    )
    expect(debts).toEqual([{ from: 'vale', to: 'juan', amount: 600 }])
  })

  it('nets loans in both directions', () => {
    const debts = getLoanDebts(
      summarizeLoans([loan('juan', 'vale', 1000), loan('vale', 'juan', 1500)]),
    )
    expect(debts).toEqual([{ from: 'juan', to: 'vale', amount: 500 }])
  })

  it('keeps pairs apart and drops the settled ones', () => {
    const debts = getLoanDebts(
      summarizeLoans([
        loan('juan', 'vale', 300, 300),
        loan('juan', 'ana', 200),
      ]),
    )
    expect(debts).toEqual([{ from: 'ana', to: 'juan', amount: 200 }])
  })

  it('is empty without loans', () => {
    expect(getLoanDebts([])).toEqual([])
  })
})
