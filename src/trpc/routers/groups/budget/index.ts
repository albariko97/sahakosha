import { createTRPCRouter } from '@/trpc/init'
import { budgetClosingProcedure } from './closing.procedure'
import { setBudgetProcedure } from './set.procedure'

export const groupBudgetRouter = createTRPCRouter({
  closing: budgetClosingProcedure,
  set: setBudgetProcedure,
})
