import {
  expectedAt,
  getDueDates,
  getValuationHistory,
  SavingsMovement,
  skipToDate,
  summarizeFund,
} from './savings'

const day = (value: string) => new Date(`${value}T00:00:00.000Z`)

const move = (
  amount: number,
  date: string,
  kind: SavingsMovement['kind'] = 'CONTRIBUTION',
  status: SavingsMovement['status'] = 'CONFIRMED',
  participantId = 'ana',
  // Entry order; by default before any valuation of the tests.
  order = 0,
): SavingsMovement => ({
  amount,
  date: day(date),
  kind,
  status,
  participantId,
  createdAt: new Date(order),
})

const valuation = (value: number, date: string, order = 0) => ({
  value,
  valuedAt: day(date),
  createdAt: new Date(order),
})

describe('return of a valuation', () => {
  it('is the real value minus what was put in', () => {
    const [entry] = getValuationHistory(
      [move(100, '2026-01-01')],
      [valuation(110, '2026-02-01')],
    )
    expect(entry).toMatchObject({ expected: 100, gain: 10, ratio: 0.1 })
  })

  it('does not treat a withdrawal as a loss', () => {
    const movements = [
      move(100, '2026-01-01'),
      move(110, '2026-03-01', 'WITHDRAWAL'),
    ]
    const [after, before] = getValuationHistory(movements, [
      valuation(110, '2026-02-01'),
      valuation(0, '2026-04-01'),
    ])
    expect(before).toMatchObject({ expected: 100, gain: 10 })
    expect(after).toMatchObject({ expected: -10, gain: 10, ratio: null })
    expect(after.change).toBe(0)
  })

  it('only subtracts the withdrawals made up to the valuation date', () => {
    const movements = [
      move(200, '2026-01-01'),
      move(50, '2026-03-01', 'WITHDRAWAL'),
    ]
    expect(expectedAt(movements, '2026-02-28')).toBe(200)
    expect(expectedAt(movements, '2026-03-01')).toBe(150)
  })

  it('leaves out a same-day movement entered after the value', () => {
    const movements = [
      move(100, '2026-02-01', 'CONTRIBUTION', 'CONFIRMED', 'ana', 1),
      move(110, '2026-02-01', 'WITHDRAWAL', 'CONFIRMED', 'ana', 3),
    ]
    const valuations = [
      valuation(110, '2026-02-01', 2),
      valuation(0, '2026-02-01', 4),
    ]
    const [after, before] = getValuationHistory(movements, valuations)
    expect(before).toMatchObject({ expected: 100, gain: 10 })
    expect(after).toMatchObject({ expected: -10, gain: 10 })
    const summary = summarizeFund(movements, [valuations[0]], '2026-02-01')
    expect(summary.estimatedValue).toBe(0)
  })

  it('counts earlier days whenever they were entered', () => {
    const [entry] = getValuationHistory(
      [move(100, '2026-01-31', 'CONTRIBUTION', 'CONFIRMED', 'ana', 9)],
      [valuation(110, '2026-02-01', 1)],
    )
    expect(entry.gain).toBe(10)
  })

  it('ignores pending movements', () => {
    const [entry] = getValuationHistory(
      [
        move(100, '2026-01-01'),
        move(100, '2026-01-02', 'CONTRIBUTION', 'PENDING'),
      ],
      [valuation(100, '2026-02-01')],
    )
    expect(entry.gain).toBe(0)
  })

  it('orders same-day valuations by when they were recorded', () => {
    const [latest] = getValuationHistory(
      [],
      [valuation(5, '2026-02-01', 1), valuation(7, '2026-02-01', 2)],
    )
    expect(latest.value).toBe(7)
  })
})

describe('summarizeFund', () => {
  it('estimates the value from the last valuation plus later movements', () => {
    const summary = summarizeFund(
      [
        move(100, '2026-01-01'),
        move(40, '2026-03-01', 'WITHDRAWAL'),
        move(30, '2026-03-05', 'CONTRIBUTION', 'CONFIRMED', 'luis'),
        move(99, '2026-03-06', 'CONTRIBUTION', 'PENDING'),
      ],
      [valuation(120, '2026-02-01')],
      '2026-04-01',
    )
    expect(summary).toMatchObject({
      expected: 90,
      estimatedValue: 110,
      pendingCount: 1,
    })
    expect(summary.byParticipant).toEqual([
      { participantId: 'ana', total: 60 },
      { participantId: 'luis', total: 30 },
    ])
  })

  it('has no value or return without a valuation', () => {
    const summary = summarizeFund([move(100, '2026-01-01')], [], '2026-04-01')
    expect(summary).toMatchObject({ latest: null, estimatedValue: null })
  })
})

describe('recurring schedules', () => {
  const monthly = {
    frequency: 'MONTHLY' as const,
    anchorDay: 31,
    nextDate: day('2026-01-31'),
    endDate: null,
  }

  it('lists every date due, keeping the day of month', () => {
    const { dates, nextDate } = getDueDates(monthly, '2026-03-31')
    expect(dates).toEqual(['2026-01-31', '2026-02-28', '2026-03-31'].map(day))
    expect(nextDate).toEqual(day('2026-04-30'))
  })

  it('stops at the end date', () => {
    const { dates } = getDueDates(
      { ...monthly, endDate: day('2026-02-28') },
      '2026-06-01',
    )
    expect(dates).toHaveLength(2)
  })

  it('owes nothing before the next date', () => {
    expect(getDueDates(monthly, '2026-01-30').dates).toEqual([])
  })

  it('skips the dates missed while paused', () => {
    expect(skipToDate(monthly, '2026-03-15')).toEqual(day('2026-03-31'))
  })
})
