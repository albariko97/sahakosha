import { createTRPCRouter } from '@/trpc/init'
import { createTripProcedure } from './create.procedure'
import { listTripsProcedure } from './list.procedure'
import { mergeTripProcedure } from './merge.procedure'
import { previewTripMergeProcedure } from './preview.procedure'
import { reopenTripProcedure } from './reopen.procedure'

export const groupTripsRouter = createTRPCRouter({
  list: listTripsProcedure,
  create: createTripProcedure,
  preview: previewTripMergeProcedure,
  merge: mergeTripProcedure,
  reopen: reopenTripProcedure,
})
