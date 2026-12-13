import { describe, expect, it } from 'vitest'
import { parseIngredient } from './ingredients'

describe('parseIngredient', () => {
  it.each([
    ['200 g Mehl', { amount: '200', unit: '7', name: 'Mehl' }],
    ['2 Esslöffel Öl', { amount: '2', unit: '6', name: 'Öl' }],
    ['3 Eier', { amount: '3', unit: null, name: 'Eier' }],
    ['½ TL Salz', { amount: '½', unit: '17', name: 'Salz' }],
    ['1-2 Zwiebeln', { amount: '1-2', unit: null, name: 'Zwiebeln' }],
    ['1,5 Liter Milch', { amount: '1,5', unit: '9', name: 'Milch' }],
    ['1 1/2 Tassen Zucker', { amount: '1 1/2', unit: '16', name: 'Zucker' }],
    ['200g Butter', { amount: '200', unit: '7', name: 'Butter' }],
    [
      '1 Pck. Vanillezucker',
      { amount: '1', unit: '12', name: 'Vanillezucker' },
    ],
    [
      '500 g Kartoffeln, mehligkochend',
      { amount: '500', unit: '7', name: 'Kartoffeln, mehligkochend' },
    ],
  ])('splits %s', (text, expected) => {
    expect(parseIngredient(text)).toEqual(expected)
  })

  it.each(['Salz und Pfeffer', 'etwas Petersilie', '200 g'])(
    'keeps %s as full name',
    (text) => {
      expect(parseIngredient(text)).toEqual({
        name: text,
        amount: null,
        unit: null,
      })
    },
  )

  it('normalizes whitespace and ignores empty text', () => {
    expect(parseIngredient('  2 EL   Zucker ')).toEqual({
      amount: '2',
      unit: '6',
      name: 'Zucker',
    })
    expect(parseIngredient('   ')).toBeNull()
  })
})
