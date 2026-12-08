import { describe, expect, it } from 'vitest'
import { createBuildVersion, parseChangelog } from './generate-about-assets'

describe('parseChangelog', () => {
  it('filters feature and fix commits and groups them newest first', () => {
    expect(
      parseChangelog(
        [
          '2026-12-07\t1234567\tfix(auth): handle expired session',
          '2026-12-07\t2345678\tfeat!: add version information',
          '2026-12-06\t3456789\tchore: update dependencies',
          '2026-12-05\t456789a\tfeat: add dependency inventory',
        ].join('\n'),
      ),
    ).toEqual([
      {
        date: '2026-12-07',
        entries: [
          {
            sha: '1234567',
            subject: 'fix(auth): handle expired session',
            type: 'fix',
          },
          {
            sha: '2345678',
            subject: 'feat!: add version information',
            type: 'feat',
          },
        ],
      },
      {
        date: '2026-12-05',
        entries: [
          {
            sha: '456789a',
            subject: 'feat: add dependency inventory',
            type: 'feat',
          },
        ],
      },
    ])
  })

  it('returns no groups when there are no feature or fix commits', () => {
    expect(
      parseChangelog('2026-12-07\t1234567\tchore: update dependencies'),
    ).toEqual([])
  })
})

describe('createBuildVersion', () => {
  it('uses the build date and short commit SHA', () => {
    expect(
      createBuildVersion(
        '2026-12-08',
        'abcdef0123456789abcdef0123456789abcdef01',
      ),
    ).toEqual({
      buildDate: '2026-12-08',
      commit: 'abcdef0',
      version: '2026-12-08 (abcdef0)',
    })
  })

  it('labels builds without metadata as development builds', () => {
    expect(createBuildVersion(undefined, undefined)).toEqual({
      buildDate: null,
      commit: null,
      version: 'dev',
    })
  })

  it('rejects partial or malformed build metadata', () => {
    expect(() => createBuildVersion('2026-12-08', undefined)).toThrow(
      'BUILD_DATE and BUILD_SHA must be provided together',
    )
    expect(() => createBuildVersion('2026-13-40', 'abcdef0')).toThrow(
      'BUILD_DATE must be a valid YYYY-MM-DD date',
    )
  })
})
