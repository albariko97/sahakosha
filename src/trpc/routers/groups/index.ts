import { createTRPCRouter } from '@/trpc/init'
import { activitiesRouter } from '@/trpc/routers/groups/activities'
import { groupBalancesRouter } from '@/trpc/routers/groups/balances'
import { groupBudgetRouter } from '@/trpc/routers/groups/budget'
import { createGroupProcedure } from '@/trpc/routers/groups/create.procedure'
import { deleteGroupProcedure } from '@/trpc/routers/groups/delete.procedure'
import { groupExpensesRouter } from '@/trpc/routers/groups/expenses'
import { getGroupProcedure } from '@/trpc/routers/groups/get.procedure'
import { groupLoansRouter } from '@/trpc/routers/groups/loans'
import { groupPasswordRouter } from '@/trpc/routers/groups/password'
import { restoreGroupProcedure } from '@/trpc/routers/groups/restore.procedure'
import { groupSavingsRouter } from '@/trpc/routers/groups/savings'
import { groupStatsRouter } from '@/trpc/routers/groups/stats'
import { groupTripsRouter } from '@/trpc/routers/groups/trips'
import { updateGroupProcedure } from '@/trpc/routers/groups/update.procedure'
import { getGroupDetailsProcedure } from './getDetails.procedure'
import { listGroupsProcedure } from './list.procedure'

export const groupsRouter = createTRPCRouter({
  expenses: groupExpensesRouter,
  balances: groupBalancesRouter,
  budget: groupBudgetRouter,
  stats: groupStatsRouter,
  activities: activitiesRouter,
  password: groupPasswordRouter,
  trips: groupTripsRouter,
  loans: groupLoansRouter,
  savings: groupSavingsRouter,

  get: getGroupProcedure,
  getDetails: getGroupDetailsProcedure,
  list: listGroupsProcedure,
  create: createGroupProcedure,
  update: updateGroupProcedure,
  delete: deleteGroupProcedure,
  restore: restoreGroupProcedure,
})
