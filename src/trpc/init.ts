import { Prisma } from '@/generated/prisma/client'
import { canAccessGroup, cookieReaderFromHeader } from '@/lib/group-access'
import { GroupPasswordErrors } from '@/lib/group-password-rules'
import { initTRPC, TRPCError } from '@trpc/server'
import type { FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch'
import superjson from 'superjson'
import { z } from 'zod'

superjson.registerCustom<Prisma.Decimal, string>(
  {
    isApplicable: (v): v is Prisma.Decimal => Prisma.Decimal.isDecimal(v),
    serialize: (v) => v.toJSON(),
    deserialize: (v) => new Prisma.Decimal(v),
  },
  'decimal.js',
)

function clientIp(req: Request) {
  // The first hop of X-Forwarded-For is the client when behind a proxy (Vercel,
  // a reverse proxy in front of the container). Without one we cannot tell
  // clients apart, and they share a single counter.
  const forwardedFor = req.headers.get('x-forwarded-for')
  if (forwardedFor) return forwardedFor.split(',')[0].trim()
  return req.headers.get('x-real-ip')?.trim() || 'unknown'
}

/**
 * @see: https://trpc.io/docs/server/context
 */
export const createTRPCContext = async ({
  req,
  resHeaders,
}: FetchCreateContextFnOptions) => {
  return {
    readCookie: cookieReaderFromHeader(req.headers.get('cookie')),
    setCookie: (serializedCookie: string) =>
      resHeaders.append('set-cookie', serializedCookie),
    ip: clientIp(req),
  }
}

export type TRPCContext = Awaited<ReturnType<typeof createTRPCContext>>

/** Thrown when a password-protected group is requested without a session. */
export const GROUP_LOCKED = GroupPasswordErrors.locked

/** Carries the wait to the client when a rate limit is hit. */
export class RateLimitedError extends Error {
  constructor(public retryAfterSeconds: number) {
    super('Too many attempts')
  }
}

// Avoid exporting the entire t-object
// since it's not very descriptive.
// For instance, the use of a t variable
// is common in i18n libraries.
const t = initTRPC.context<TRPCContext>().create({
  /**
   * @see https://trpc.io/docs/server/data-transformers
   */
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        retryAfterSeconds:
          error.cause instanceof RateLimitedError
            ? error.cause.retryAfterSeconds
            : undefined,
      },
    }
  },
})

// Base router and procedure helpers
export const createTRPCRouter = t.router
export const baseProcedure = t.procedure

/**
 * For every procedure that reads or changes one group's data. Rejects the call
 * unless the group has no password or the request carries a valid session
 * cookie for it. Procedures add their own input on top: tRPC merges inputs.
 */
export const groupProcedure = baseProcedure
  .input(z.object({ groupId: z.string().min(1) }))
  .use(async ({ ctx, input, next }) => {
    if (!(await canAccessGroup(input.groupId, ctx.readCookie))) {
      throw new TRPCError({ code: 'UNAUTHORIZED', message: GROUP_LOCKED })
    }
    return next()
  })
