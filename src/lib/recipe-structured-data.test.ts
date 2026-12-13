import { describe, expect, it } from 'vitest'
import {
  parseGermanDuration,
  preparationSteps,
  serializeJsonLd,
  toSchemaOrgRecipe,
} from './recipe-structured-data'
import { formatIsoDuration } from '@/lib/recipe-import/duration'

describe('parseGermanDuration', () => {
  it.each([
    ['1 Std. 30 Min.', 'PT1H30M'],
    ['45 Minuten', 'PT45M'],
    ['30 Min', 'PT30M'],
    ['ca. 1,5 h', 'PT1H30M'],
    ['2 Stunden', 'PT2H'],
    ['1 Tag 2 Std.', 'P1DT2H'],
    ['2 Tage', 'P2D'],
    ['90min', 'PT1H30M'],
  ])('reads %s', (value, expected) => {
    expect(parseGermanDuration(value)).toBe(expected)
  })

  it.each([null, '', 'über Nacht', '30-40 Min.', '30', '0 Min.', '1 Std. und'])(
    'leaves %s out',
    (value) => {
      expect(parseGermanDuration(value)).toBeNull()
    },
  )

  it.each(['PT1H30M', 'PT45M', 'P1DT2H5M', 'PT2H'])(
    'round-trips %s with the import formatting',
    (iso) => {
      expect(parseGermanDuration(formatIsoDuration(iso))).toBe(iso)
    },
  )
})

describe('preparationSteps', () => {
  it('returns one step per paragraph and list item', () => {
    expect(
      preparationSteps(
        '<p>Ofen <strong>vorheizen</strong>.</p><ol><li>Mehl &amp; Zucker mischen.</li><li>Backen<br>und kühlen.</li></ol>',
      ),
    ).toEqual([
      'Ofen vorheizen.',
      'Mehl & Zucker mischen.',
      'Backen und kühlen.',
    ])
  })

  it('splits plain text into lines', () => {
    expect(preparationSteps('Erst schneiden.\nDann kochen.')).toEqual([
      'Erst schneiden.',
      'Dann kochen.',
    ])
  })

  it('returns no steps without preparation', () => {
    expect(preparationSteps(null)).toEqual([])
    expect(preparationSteps('<p> </p>')).toEqual([])
  })
})

describe('toSchemaOrgRecipe', () => {
  it('maps every published field', () => {
    expect(
      toSchemaOrgRecipe(
        {
          name: 'Apfelkuchen',
          subtitle: 'Saftig',
          tags: ['Herbst', 'Obst, frisch'],
          category: '6',
          rating: 5,
          difficulty: 'easy',
          servings: '12 Stücke',
          preparationTime: '30 Min.',
          cookingTime: '1 Std.',
          restTime: '2 Std.',
          ingredients: [
            { name: 'Mehl', amount: '200', unit: '7' },
            { name: 'Äpfel', amount: '3', unit: null },
            { name: 'Salz', amount: null, unit: '13' },
          ],
          preparations: '<p>Backen.</p>',
          source: 'https://example.com/kuchen',
          revision: 4,
          hasImage: true,
        },
        { imageUrl: 'https://cookbook.test/api/shared-recipe-image?token=t' },
      ),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: 'Apfelkuchen',
      description: 'Saftig',
      image: 'https://cookbook.test/api/shared-recipe-image?token=t',
      recipeCategory: 'Kuchen',
      keywords: ['Herbst', 'Obst, frisch'],
      recipeYield: '12 Stücke',
      prepTime: 'PT30M',
      cookTime: 'PT1H',
      recipeIngredient: ['200 g Mehl', '3 Äpfel', 'Prise Salz'],
      recipeInstructions: [{ '@type': 'HowToStep', text: 'Backen.' }],
      isBasedOn: 'https://example.com/kuchen',
    })
  })

  it('leaves out empty values, text sources, and unreadable times', () => {
    expect(
      toSchemaOrgRecipe({
        name: 'Suppe',
        subtitle: ' ',
        tags: [],
        category: null,
        servings: null,
        preparationTime: 'über Nacht',
        ingredients: [],
        preparations: null,
        source: 'Omas Kochbuch',
      }),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: 'Suppe',
    })
  })
})

describe('serializeJsonLd', () => {
  it('cannot close the script element and preserves the text', () => {
    const value = { name: '</script><script>alert(1)</script> & \u2028' }
    const json = serializeJsonLd(value)

    expect(json).not.toMatch(/<|>|&|\u2028/)
    expect(JSON.parse(json)).toEqual(value)
  })
})
