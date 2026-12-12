import { groupProcedure } from '@/trpc/init'
import { z } from 'zod'
import { buildTripMergePlan } from './plan'

/** What merging the trip would add to the household, without changing anything. */
export const previewTripMergeProcedure = groupProcedure
  .input(
    z.object({
      groupId: z.string().min(1),
      rate: z.number().positive().finite().optional(),
    }),
  )
  .query(async ({ input: { groupId, rate } }) => {
    const plan = await buildTripMergePlan(groupId, rate)
    return {
      householdId: plan.household.id,
      householdName: plan.household.name,
      householdCurrency: {
        currency: plan.household.currency,
        currencyCode: plan.household.currencyCode,
      },
      sameCurrency: plan.sameCurrency,
      entries: plan.entries,
    }
  })
