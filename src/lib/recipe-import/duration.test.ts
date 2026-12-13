import { describe, expect, it } from 'vitest'
import { formatIsoDuration } from './duration'

describe('formatIsoDuration', () => {
  it.each([
    ['PT45M', '45 Min.'],
    ['PT2H', '2 Std.'],
    ['PT1H30M', '1 Std. 30 Min.'],
    ['PT90M', '1 Std. 30 Min.'],
    ['P1DT2H', '1 Tag 2 Std.'],
    ['P2D', '2 Tage'],
    ['PT20M30S', '21 Min.'],
    ['pt15m', '15 Min.'],
  ])('formats %s', (value, expected) => {
    expect(formatIsoDuration(value)).toBe(expected)
  })

  it.each(['30 Minuten', 'P', 'PT', 'PT0M', 'P1Y', '', 'PT-5M'])(
    'returns null for invalid or empty duration %j',
    (value) => {
      expect(formatIsoDuration(value)).toBeNull()
    },
  )

  it.each([undefined, null, 30])(
    'returns null for missing value %j',
    (value) => {
      expect(formatIsoDuration(value)).toBeNull()
    },
  )
})
