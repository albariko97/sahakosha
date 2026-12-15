/**
 * Joint savings funds. Pure calculations over a fund's movements (money put in
 * or taken out) and valuations (what the fund was really worth on a date).
 *
 * The return of a valuation is `value - expected`, where `expected` is what was
 * contributed minus what was withdrawn up to that date. Because withdrawals
 * lower the expected total too, taking money out never looks like a loss.
 * Nothing is stored: backdating a movement recomputes the history.
 */

import { nextRecurringDate } from '@/lib/recurrence'

export type SavingsMovement = {
  participantId: string
  kind: 'CONTRIBUTION' | 'WITHDRAWAL'
  status: 'PENDING' | 'CONFIRMED'
  amount: number
  date: Date
  /** When it was entered; orders it against a valuation of the same day. */
  createdAt: Date
}

export type SavingsValuation = {
  value: number
  valuedAt: Date
  createdAt: Date
}

export type ContributionSchedule = {
  frequency: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
  anchorDay: number | null
  nextDate: Date
  endDate: Date | null
}

/** Two years of daily contributions; bounds a single generation run. */
const MAX_DUE_DATES = 800

/** `YYYY-MM-DD` of a date-only value (stored as UTC midnight). */
export function dayKey(date: Date) {
  return date.toISOString().slice(0, 10)
}

const signed = (m: SavingsMovement) =>
  m.kind === 'WITHDRAWAL' ? -m.amount : m.amount

/**
 * Confirmed contributions minus withdrawals dated up to `day`, inclusive.
 *
 * With `recordedBy`, a movement of that very day entered after that moment is
 * left out: a value written down before a same-day withdrawal did not include
 * it. Earlier days always count, whenever they were entered.
 */
export function expectedAt(
  movements: SavingsMovement[],
  day: string,
  recordedBy?: Date,
) {
  return movements
    .filter((m) => {
      if (m.status !== 'CONFIRMED') return false
      const movementDay = dayKey(m.date)
      if (movementDay !== day) return movementDay < day
      return !recordedBy || m.createdAt <= recordedBy
    })
    .reduce((sum, m) => sum + signed(m), 0)
}

/** Unconfirmed movements dated up to `day`: they are missing from `expectedAt`. */
export function pendingUpTo(movements: SavingsMovement[], day: string) {
  return movements.filter(
    (m) => m.status === 'PENDING' && dayKey(m.date) <= day,
  )
}

/**
 * Each valuation with its expected total and return, newest first. `change` is
 * how much the return moved since the previous valuation.
 */
export function getValuationHistory<T extends SavingsValuation>(
  movements: SavingsMovement[],
  valuations: T[],
) {
  const oldestFirst = [...valuations].sort(
    (a, b) =>
      dayKey(a.valuedAt).localeCompare(dayKey(b.valuedAt)) ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  )
  let previous: number | null = null
  const history = oldestFirst.map((valuation) => {
    const expected = expectedAt(
      movements,
      dayKey(valuation.valuedAt),
      valuation.createdAt,
    )
    const gain = valuation.value - expected
    const change: number | null = previous === null ? null : gain - previous
    previous = gain
    return {
      ...valuation,
      expected,
      gain,
      // A percentage of zero or of a negative total means nothing.
      ratio: expected > 0 ? gain / expected : null,
      change,
    }
  })
  return history.reverse()
}

export function summarizeFund<T extends SavingsValuation>(
  movements: SavingsMovement[],
  valuations: T[],
  today: string,
) {
  const history = getValuationHistory(movements, valuations)
  const latest = history[0] ?? null
  const byParticipant = new Map<string, number>()
  for (const movement of movements) {
    if (movement.status !== 'CONFIRMED' || dayKey(movement.date) > today)
      continue
    byParticipant.set(
      movement.participantId,
      (byParticipant.get(movement.participantId) ?? 0) + signed(movement),
    )
  }
  const expected = expectedAt(movements, today)
  return {
    expected,
    latest,
    /** Last real value plus what moved after it; `null` without a valuation. */
    estimatedValue: latest ? latest.value + expected - latest.expected : null,
    pendingCount: movements.filter((m) => m.status === 'PENDING').length,
    byParticipant: [...byParticipant].map(([participantId, total]) => ({
      participantId,
      total,
    })),
  }
}

/** The dates a schedule owes up to `today`, and where its cursor moves to. */
export function getDueDates(schedule: ContributionSchedule, today: string) {
  const dates: Date[] = []
  let next = schedule.nextDate
  const end = schedule.endDate ? dayKey(schedule.endDate) : null
  while (
    schedule.frequency !== 'NONE' &&
    dates.length < MAX_DUE_DATES &&
    dayKey(next) <= today &&
    (end === null || dayKey(next) <= end)
  ) {
    dates.push(next)
    next = nextRecurringDate(schedule.frequency, next, schedule.anchorDay)
  }
  return { dates, nextDate: next }
}

/** First scheduled date from `today` on, used to skip what a pause missed. */
export function skipToDate(schedule: ContributionSchedule, today: string) {
  let next = schedule.nextDate
  while (schedule.frequency !== 'NONE' && dayKey(next) < today) {
    next = nextRecurringDate(schedule.frequency, next, schedule.anchorDay)
  }
  return next
}
