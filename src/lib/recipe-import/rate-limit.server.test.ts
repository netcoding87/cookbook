import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createPhotoImportLimiter,
  createRateLimiter,
  recipeImportRateLimiter,
  recipePhotoImportLimiter,
} from './rate-limit.server'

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

describe('createPhotoImportLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('allows five photo imports per user within ten minutes', () => {
    const limiter = createPhotoImportLimiter({ dailyLimit: 100 })
    for (let i = 0; i < 5; i++) expect(limiter.tryAcquire('a')).toBe(true)
    expect(limiter.tryAcquire('a')).toBe(false)
    vi.advanceTimersByTime(10 * 60 * 1000)
    expect(limiter.tryAcquire('a')).toBe(true)
  })

  it('does not consume the daily budget when a user is over their limit', () => {
    const limiter = createPhotoImportLimiter({ perUserLimit: 1, dailyLimit: 2 })
    expect(limiter.tryAcquire('a')).toBe(true)
    expect(limiter.tryAcquire('a')).toBe(false)
    expect(limiter.tryAcquire('a')).toBe(false)
    expect(limiter.tryAcquire('b')).toBe(true)
  })

  it('rejects all users once the daily limit is reached', () => {
    const limiter = createPhotoImportLimiter({ dailyLimit: 2 })
    expect(limiter.tryAcquire('a')).toBe(true)
    expect(limiter.tryAcquire('b')).toBe(true)
    expect(limiter.tryAcquire('c')).toBe(false)
    vi.advanceTimersByTime(24 * 60 * 60 * 1000)
    expect(limiter.tryAcquire('c')).toBe(true)
  })

  it('is independent of the link import limit', () => {
    const photo = createPhotoImportLimiter({ dailyLimit: 100 })
    for (let i = 0; i < 5; i++) photo.tryAcquire('a')
    expect(photo.tryAcquire('a')).toBe(false)
    expect(recipeImportRateLimiter.tryAcquire('a')).toBe(true)
  })

  it('shares one limiter per configured daily limit', () => {
    expect(recipePhotoImportLimiter(10)).toBe(recipePhotoImportLimiter(10))
    expect(recipePhotoImportLimiter(20)).not.toBe(recipePhotoImportLimiter(10))
  })
})
