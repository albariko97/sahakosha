import { getGroupExpenses } from '@/lib/api'
import { getBalances } from '@/lib/balances'
import { prisma } from '@/lib/prisma'
import { planTripMerge, TripMergeError } from '@/lib/trip-merge'
import { getCurrencyFromGroup } from '@/lib/utils'
import { TRPCError } from '@trpc/server'

/**
 * Loads a trip and works out the entries its merge would create in the
 * household group. Shared by `preview` (read only) and `merge`.
 */
export async function buildTripMergePlan(
  tripId: string,
  rate: number | undefined,
) {
  const trip = await prisma.group.findUnique({
    where: { id: tripId },
    include: {
      participants: true,
      parentGroup: true,
    },
  })
  if (!trip || trip.kind !== 'TRIP' || !trip.parentGroup) {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: 'This group is not a trip of a household group.',
    })
  }
  const household = trip.parentGroup

  const tripCurrency = getCurrencyFromGroup(trip)
  const householdCurrency = getCurrencyFromGroup(household)
  const sameCurrency =
    tripCurrency.code === householdCurrency.code &&
    (tripCurrency.code !== '' || trip.currency === household.currency)

  if (!sameCurrency && rate === undefined) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'RATE_REQUIRED' })
  }

  const expenses = await getGroupExpenses(tripId)
  const links = Object.fromEntries(
    trip.participants.map((p) => [p.id, p.householdParticipantId]),
  )

  try {
    const entries = planTripMerge({
      tripBalances: getBalances(expenses),
      links,
      conversion: sameCurrency
        ? undefined
        : {
            rate: rate!,
            tripDecimalDigits: tripCurrency.decimal_digits,
            householdDecimalDigits: householdCurrency.decimal_digits,
          },
    })
    return {
      trip,
      household,
      sameCurrency,
      tripCurrencyCode: tripCurrency.code || trip.currency,
      entries,
    }
  } catch (error) {
    if (error instanceof TripMergeError) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: error.code })
    }
    throw error
  }
}
