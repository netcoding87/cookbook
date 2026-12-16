import { describe, expect, it } from 'vitest'
import { escapeHtml, orderedStepList } from './preparation-html'

describe('escapeHtml', () => {
  it('escapes markup characters', () => {
    expect(escapeHtml('<b>Salz & Pfeffer</b>')).toBe(
      '&lt;b&gt;Salz &amp; Pfeffer&lt;/b&gt;',
    )
  })
})

describe('orderedStepList', () => {
  it('keeps the order and escapes each step', () => {
    expect(orderedStepList(['Mehl <sieben>', 'Teig\nkneten'])).toBe(
      '<ol><li>Mehl &lt;sieben&gt;</li><li>Teig<br>kneten</li></ol>',
    )
  })

  it('returns an empty string without steps', () => {
    expect(orderedStepList([])).toBe('')
  })
})
