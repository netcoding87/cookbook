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
