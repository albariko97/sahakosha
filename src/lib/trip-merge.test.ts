import { getBalances } from './balances'
import { planTripMerge, TripMergeError } from './trip-merge'

const bal = (totals: Record<string, number>) =>
  Object.fromEntries(
    Object.entries(totals).map(([id, total]) => [
      id,
      { paid: 0, paidFor: 0, total },
    ]),
  )

describe('planTripMerge', () => {
  const links = { tA: 'hA', tB: 'hB', tC: 'hC' }

  it('turns a couple trip into a single entry from the debtor to the creditor', () => {
    const plan = planTripMerge({
      tripBalances: bal({ tA: 15000, tB: -15000 }),
      links,
    })
    expect(plan).toEqual([
      {
        paidBy: 'hA',
        paidFor: 'hB',
        amount: 15000,
        originalAmount: null,
        conversionRate: null,
      },
    ])
  })

  it('creates nothing when the trip is settled', () => {
    expect(
      planTripMerge({ tripBalances: bal({ tA: 0, tB: 0 }), links }),
    ).toEqual([])
  })

  it('settles three members with the minimal number of transfers', () => {
    const plan = planTripMerge({
      tripBalances: bal({ tA: 10000, tB: -4000, tC: -6000 }),
      links,
    })
    expect(plan).toHaveLength(2)
    const net: Record<string, number> = {}
    for (const e of plan) {
      net[e.paidBy] = (net[e.paidBy] ?? 0) + e.amount
      net[e.paidFor] = (net[e.paidFor] ?? 0) - e.amount
    }
    expect(net).toEqual({ hA: 10000, hB: -4000, hC: -6000 })
  })

  it('fails when someone with a balance is not linked to a household member', () => {
    expect(() =>
      planTripMerge({ tripBalances: bal({ tA: 500, tX: -500 }), links }),
    ).toThrow(TripMergeError)
  })

  it('ignores unlinked participants whose balance is zero', () => {
    expect(
      planTripMerge({ tripBalances: bal({ tA: 500, tB: -500, tX: 0 }), links }),
    ).toHaveLength(1)
  })

  it('adds up two trip participants linked to the same member', () => {
    const plan = planTripMerge({
      tripBalances: bal({ tA: 300, tA2: 200, tB: -500 }),
      links: { ...links, tA2: 'hA' },
    })
    expect(plan).toEqual([
      {
        paidBy: 'hA',
        paidFor: 'hB',
        amount: 500,
        originalAmount: null,
        conversionRate: null,
      },
    ])
  })

  it('converts each transfer and keeps the original amount and rate', () => {
    const plan = planTripMerge({
      tripBalances: bal({ tA: 12345, tB: -12345 }), // 123.45 EUR
      links,
      conversion: {
        rate: 4300,
        tripDecimalDigits: 2,
        householdDecimalDigits: 0,
      },
    })
    // 123.45 EUR * 4300 COP = 530,835 COP
    expect(plan).toEqual([
      {
        paidBy: 'hA',
        paidFor: 'hB',
        amount: 530835,
        originalAmount: 12345,
        conversionRate: 4300,
      },
    ])
  })

  it('rejects a non positive exchange rate', () => {
    expect(() =>
      planTripMerge({
        tripBalances: bal({ tA: 1, tB: -1 }),
        links,
        conversion: {
          rate: 0,
          tripDecimalDigits: 2,
          householdDecimalDigits: 2,
        },
      }),
    ).toThrow('positive')
  })

  it('leaves the household balances moved by exactly the trip net', () => {
    // Trip: A paid 90 for both, B paid 30 for both -> A is owed 30, B owes 30.
    const trip = getBalances([
      {
        id: 'e1',
        amount: 9000,
        splitMode: 'EVENLY',
        isReimbursement: false,
        paidBy: { id: 'tA' },
        paidFor: [
          { participant: { id: 'tA' }, shares: 1 },
          { participant: { id: 'tB' }, shares: 1 },
        ],
      },
      {
        id: 'e2',
        amount: 3000,
        splitMode: 'EVENLY',
        isReimbursement: false,
        paidBy: { id: 'tB' },
        paidFor: [
          { participant: { id: 'tA' }, shares: 1 },
          { participant: { id: 'tB' }, shares: 1 },
        ],
      },
    ] as never)
    const plan = planTripMerge({ tripBalances: trip, links })
    const entries = plan.map((e, i) => ({
      id: `m${i}`,
      amount: e.amount,
      splitMode: 'BY_AMOUNT',
      isReimbursement: true,
      paidBy: { id: e.paidBy },
      paidFor: [{ participant: { id: e.paidFor }, shares: e.amount }],
    }))
    const household = getBalances(entries as never)
    expect(household.hA.total).toBe(3000)
    expect(household.hB.total).toBe(-3000)
  })
})
