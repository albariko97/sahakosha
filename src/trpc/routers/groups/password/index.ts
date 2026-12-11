import { createTRPCRouter } from '@/trpc/init'
import { removeGroupPasswordProcedure } from './remove.procedure'
import { setGroupPasswordProcedure } from './set.procedure'
import { unlockGroupProcedure } from './unlock.procedure'

export const groupPasswordRouter = createTRPCRouter({
  unlock: unlockGroupProcedure,
  set: setGroupPasswordProcedure,
  remove: removeGroupPasswordProcedure,
})
