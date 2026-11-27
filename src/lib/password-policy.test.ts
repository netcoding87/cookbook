import { describe, expect, it } from 'vitest'
import { getPasswordRequirements, isValidPassword } from './password-policy'

describe('password policy', () => {
  it('requires lowercase and uppercase letters, a number, and at least eight characters', () => {
    expect(isValidPassword('Abcdefg1')).toBe(true)
    expect(isValidPassword('abcdefg1')).toBe(false)
    expect(isValidPassword('ABCDEFG1')).toBe(false)
    expect(isValidPassword('Abcdefgh')).toBe(false)
    expect(isValidPassword('Abcdef1')).toBe(false)
    expect(isValidPassword('Äbcdefg١')).toBe(true)
  })

  it('counts Unicode characters for the minimum and enforces Better Auth’s maximum length', () => {
    expect(getPasswordRequirements('A1abc😀').minLength).toBe(false)
    expect(isValidPassword(`A1${'a'.repeat(126)}`)).toBe(true)
    expect(isValidPassword(`A1${'a'.repeat(127)}`)).toBe(false)
  })
})
