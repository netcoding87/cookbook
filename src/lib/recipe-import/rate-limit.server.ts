type Window = { start: number; count: number }

/**
 * Fixed-window limiter kept in process memory. Suitable for a single app
 * instance; counts reset on restart.
 */
export function createRateLimiter({
  limit,
  windowMs,
}: {
  limit: number
  windowMs: number
}) {
  const windows = new Map<string, Window>()

  function prune(now: number) {
    for (const [key, window] of windows) {
      if (now - window.start >= windowMs) windows.delete(key)
    }
  }

  return {
    /** Counts an attempt and returns whether it is within the limit. */
    tryAcquire(key: string): boolean {
      const now = Date.now()
      if (windows.size > 1000) prune(now)
      const window = windows.get(key)
      if (!window || now - window.start >= windowMs) {
        windows.set(key, { start: now, count: 1 })
        return true
      }
      if (window.count >= limit) return false
      window.count++
      return true
    },
  }
}

export const recipeImportRateLimiter = createRateLimiter({
  limit: 10,
  windowMs: 10 * 60 * 1000,
})

const tenMinutesMs = 10 * 60 * 1000
const dayMs = 24 * 60 * 60 * 1000

/**
 * Photo import limits: per user within ten minutes and for all users
 * together per day. The per-user check runs first so that a user at their
 * own limit does not consume the shared daily budget.
 */
export function createPhotoImportLimiter({
  perUserLimit = 5,
  dailyLimit,
}: {
  perUserLimit?: number
  dailyLimit: number
}) {
  const perUser = createRateLimiter({
    limit: perUserLimit,
    windowMs: tenMinutesMs,
  })
  const daily = createRateLimiter({ limit: dailyLimit, windowMs: dayMs })
  return {
    tryAcquire(userId: string): boolean {
      return perUser.tryAcquire(userId) && daily.tryAcquire('global')
    },
  }
}

let photoImportLimiter: {
  dailyLimit: number
  limiter: ReturnType<typeof createPhotoImportLimiter>
} | null = null

/** Shared photo import limiter for the configured daily limit. */
export function recipePhotoImportLimiter(dailyLimit: number) {
  if (photoImportLimiter?.dailyLimit !== dailyLimit) {
    photoImportLimiter = {
      dailyLimit,
      limiter: createPhotoImportLimiter({ dailyLimit }),
    }
  }
  return photoImportLimiter.limiter
}
