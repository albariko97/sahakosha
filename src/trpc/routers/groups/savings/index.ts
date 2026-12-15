import { createTRPCRouter } from '@/trpc/init'
import * as contributions from './contributions.procedures'
import * as funds from './funds.procedures'
import * as movements from './movements.procedures'

export const groupSavingsRouter = createTRPCRouter({
  list: funds.listFundsProcedure,
  get: funds.getFundProcedure,
  createFund: funds.createFundProcedure,
  updateFund: funds.updateFundProcedure,
  archiveFund: funds.archiveFundProcedure,
  deleteFund: funds.deleteFundProcedure,
  createContribution: contributions.createContributionProcedure,
  updateContribution: contributions.updateContributionProcedure,
  setContributionActive: contributions.setContributionActiveProcedure,
  deleteContribution: contributions.deleteContributionProcedure,
  addMovement: movements.addMovementProcedure,
  confirmMovements: movements.confirmMovementsProcedure,
  deleteMovement: movements.deleteMovementProcedure,
  addValuation: movements.addValuationProcedure,
  deleteValuation: movements.deleteValuationProcedure,
})
