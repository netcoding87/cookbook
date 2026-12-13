import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRateLimiter } from './rate-limit.server'

describe('createRateLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('allows attempts up to the limit per key', () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 })
    expect(limiter.tryAcquire('a')).toBe(true)
    expect(limiter.tryAcquire('a')).toBe(true)
    expect(limiter.tryAcquire('b')).toBe(true)
  })

  it('rejects attempts beyond the limit', () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 })
    limiter.tryAcquire('a')
    limiter.tryAcquire('a')
    expect(limiter.tryAcquire('a')).toBe(false)
    expect(limiter.tryAcquire('b')).toBe(true)
  })

  it('resets after the window', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 })
    expect(limiter.tryAcquire('a')).toBe(true)
    vi.advanceTimersByTime(999)
    expect(limiter.tryAcquire('a')).toBe(false)
    vi.advanceTimersByTime(1)
    expect(limiter.tryAcquire('a')).toBe(true)
  })
})
