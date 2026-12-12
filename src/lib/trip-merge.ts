import { Balances, getSuggestedReimbursements } from '@/lib/balances'

export class TripMergeError extends Error {
  constructor(
    public code: 'UNLINKED_PARTICIPANT' | 'INVALID_RATE',
    message: string,
  ) {
    super(message)
    this.name = 'TripMergeError'
  }
}

export type TripMergeEntry = {
  /** Household participant who is owed (recorded as the payer) */
  paidBy: string
  /** Household participant who owes (the only one the entry is paid for) */
  paidFor: string
  /** Amount in the household group's currency, minor units */
  amount: number
  /** Amount in the trip's currency, set only when the currencies differ */
  originalAmount: number | null
  conversionRate: number | null
}

export type TripMergeInput = {
  /** Net balance of each trip participant (see `getBalances`) */
  tripBalances: Balances
  /** Trip participant id -> household participant id */
  links: Record<string, string | null | undefined>
  /**
   * Exchange rate, in major units of the household currency per major unit of
   * the trip currency. Leave out when both groups use the same currency.
   */
  conversion?: {
    rate: number
    tripDecimalDigits: number
    householdDecimalDigits: number
  }
}

/**
 * Works out what a trip leaves pending between household members and returns
 * the entries that settle it in the household group.
 *
 * Each trip participant's net balance is added to the household member they
 * stand for, then the same minimal-payments rule used by the balances page
 * (`getSuggestedReimbursements`) turns those nets into transfers. A transfer
 * "A paid for B, 300" raises what B owes A by exactly 300, so after the merge
 * the household balances move by each member's net result of the trip, and by
 * nothing else.
 *
 * Returns no entries when the trip is already settled.
 */
export function planTripMerge({
  tripBalances,
  links,
  conversion,
}: TripMergeInput): TripMergeEntry[] {
  if (
    conversion &&
    !(conversion.rate > 0 && Number.isFinite(conversion.rate))
  ) {
    throw new TripMergeError(
      'INVALID_RATE',
      'The exchange rate must be positive.',
    )
  }

  const nets: Balances = {}
  for (const [tripParticipantId, { total }] of Object.entries(tripBalances)) {
    if (total === 0) continue
    const householdId = links[tripParticipantId]
    if (!householdId) {
      throw new TripMergeError(
        'UNLINKED_PARTICIPANT',
        `Trip participant ${tripParticipantId} has a balance but is not linked to a household member.`,
      )
    }
    nets[householdId] ??= { paid: 0, paidFor: 0, total: 0 }
    nets[householdId].total += total
  }

  const factor = conversion
    ? conversion.rate *
      10 ** (conversion.householdDecimalDigits - conversion.tripDecimalDigits)
    : 1

  return getSuggestedReimbursements(nets)
    .map(({ from, to, amount }) => ({
      paidBy: to,
      paidFor: from,
      amount: conversion ? Math.round(amount * factor) : amount,
      originalAmount: conversion ? amount : null,
      conversionRate: conversion ? conversion.rate : null,
    }))
    .filter((entry) => entry.amount > 0)
}
