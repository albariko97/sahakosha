import { createTRPCRouter } from '@/trpc/init'
import { addRepaymentProcedure } from './add-repayment.procedure'
import { createLoanProcedure } from './create.procedure'
import { deleteRepaymentProcedure } from './delete-repayment.procedure'
import { deleteLoanProcedure } from './delete.procedure'
import { listLoansProcedure } from './list.procedure'
import { updateLoanProcedure } from './update.procedure'

export const groupLoansRouter = createTRPCRouter({
  list: listLoansProcedure,
  create: createLoanProcedure,
  update: updateLoanProcedure,
  delete: deleteLoanProcedure,
  addRepayment: addRepaymentProcedure,
  deleteRepayment: deleteRepaymentProcedure,
})
