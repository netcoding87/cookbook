import { describe, expect, it } from 'vitest'
import { getAuthErrorMessage } from './auth-errors'

describe('getAuthErrorMessage', () => {
  it('translates a known Better Auth error code', () => {
    expect(getAuthErrorMessage({ code: 'TOKEN_EXPIRED' }, 'Fehler')).toBe(
      'Der Bestätigungslink ist abgelaufen.',
    )
  })

  it.each([
    ['an unknown code', { code: 'SOMETHING_NEW' }],
    ['no code', {}],
  ])('falls back for %s', (_name, error) => {
    expect(getAuthErrorMessage(error, 'Fehler')).toBe('Fehler')
  })
})
