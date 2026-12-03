import { describe, expect, it } from 'vitest'
import { sanitizeRecipePreparation } from './recipe-preparation.server'

describe('recipe preparation formatting', () => {
  it('preserves bold, italic, underline, and ordered and unordered lists', () => {
    const source =
      '<p><strong>Mix</strong> <em>well</em> <u>first</u></p><ol><li><p>Cook</p></li></ol><ul><li><p>Serve</p></li></ul>'
    expect(sanitizeRecipePreparation(source)).toBe(source)
  })

  it('removes executable content and unsafe attributes', () => {
    expect(
      sanitizeRecipePreparation(
        '<p onclick="alert(1)">Safe<script>alert(1)</script><img src=x onerror=alert(1)></p>',
      ),
    ).toBe('<p>Safe</p>')
  })
})
