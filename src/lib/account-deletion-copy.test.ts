import { describe, expect, it } from 'vitest'
import {
  accountDeletionEmailText,
  accountDeletionFarewell,
} from './account-deletion-copy'

describe('account deletion copy', () => {
  it('builds the email body from the farewell paragraphs separated by a blank line', () => {
    expect(accountDeletionEmailText).toBe(
      `${accountDeletionFarewell[0]}\n\n${accountDeletionFarewell[1]}`,
    )
    expect(accountDeletionEmailText).not.toContain('http')
  })
})
