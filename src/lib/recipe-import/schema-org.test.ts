import { describe, expect, it } from 'vitest'
import { findJsonLdRecipe } from './json-ld'
import { toRecipeImportDraft } from './mapper'
import { mapSchemaOrgRecipe, plainText } from './schema-org'
import { toSchemaOrgRecipe } from '@/lib/recipe-structured-data'

const pageUrl = 'https://www.example.com/rezepte/kartoffelsuppe'

const chefkochLikePage = `<!doctype html><html><head>
<script type="application/ld+json">{"@context":"http://schema.org","@type":"BreadcrumbList","itemListElement":[]}</script>
<script type="application/ld+json">
{
  "@context": "http://schema.org",
  "@type": "Recipe",
  "image": "https://img.example.com/suppe.jpg",
  "recipeCategory": "Suppe",
  "recipeIngredient": ["500 g Kartoffel(n), mehligkochend", "1 Zwiebel(n)", "1 Liter Gemüsebrühe", "Salz und Pfeffer"],
  "name": "Omas Kartoffelsuppe &amp; Würstchen",
  "description": "Einfach und lecker.",
  "recipeInstructions": "Kartoffeln schälen und würfeln.\\n\\nZwiebel andünsten, Brühe zugeben.\\nAlles 20 Minuten köcheln lassen.",
  "recipeYield": "4 Portion(en)",
  "prepTime": "P0DT0H20M",
  "cookTime": "P0DT0H25M",
  "totalTime": "P0DT0H45M",
  "keywords": "Suppe, Kartoffel, einfach",
  "aggregateRating": {"@type": "AggregateRating", "ratingValue": 4.6}
}
</script></head><body></body></html>`

describe('mapSchemaOrgRecipe', () => {
  it('maps a Chefkoch-like recipe page', () => {
    const node = findJsonLdRecipe(chefkochLikePage)
    expect(node).not.toBeNull()
    const { recipe, imageUrl } = mapSchemaOrgRecipe(node!, pageUrl)
    expect(imageUrl).toBe('https://img.example.com/suppe.jpg')
    expect(toRecipeImportDraft(recipe)).toEqual({
      name: 'Omas Kartoffelsuppe & Würstchen',
      subtitle: 'Einfach und lecker.',
      tags: [],
      category: null,
      rating: null,
      difficulty: null,
      servings: '4 Portion(en)',
      preparationTime: '20 Min.',
      cookingTime: '25 Min.',
      restTime: null,
      ingredients: [
        { amount: '500', unit: '7', name: 'Kartoffel(n), mehligkochend' },
        { amount: '1', unit: null, name: 'Zwiebel(n)' },
        { amount: '1', unit: '9', name: 'Gemüsebrühe' },
        { amount: null, unit: null, name: 'Salz und Pfeffer' },
      ],
      preparations:
        '<p>Kartoffeln schälen und würfeln.</p><p>Zwiebel andünsten, Brühe zugeben.</p><p>Alles 20 Minuten köcheln lassen.</p>',
      source: pageUrl,
    })
  })

  it('maps steps and sections into ordered lists', () => {
    const { recipe } = mapSchemaOrgRecipe(
      {
        name: 'Kuchen',
        recipeInstructions: [
          { '@type': 'HowToStep', text: 'Ofen vorheizen.' },
          {
            '@type': 'HowToSection',
            name: 'Teig',
            itemListElement: [
              {
                '@type': 'HowToStep',
                text: 'Mehl &amp; Zucker <em>mischen</em>.',
              },
              'Eier zugeben.',
            ],
          },
          { '@type': 'HowToStep', name: 'Backen.' },
        ],
      },
      pageUrl,
    )
    expect(toRecipeImportDraft(recipe).preparations).toBe(
      '<ol><li>Ofen vorheizen.</li></ol><p><strong>Teig</strong></p><ol><li>Mehl &amp; Zucker mischen.</li><li>Eier zugeben.</li></ol><ol><li>Backen.</li></ol>',
    )
  })

  it('omits long descriptions and resolves image objects', () => {
    const { recipe, imageUrl } = mapSchemaOrgRecipe(
      {
        name: 'Brot',
        description: 'x'.repeat(161),
        recipeYield: [1, '1 Laib'],
        image: [{ '@type': 'ImageObject', url: '/bilder/brot.webp' }],
      },
      pageUrl,
    )
    expect(recipe.subtitle).toBeNull()
    expect(recipe.servings).toBe('1')
    expect(imageUrl).toBe('https://www.example.com/bilder/brot.webp')
  })

  it('ignores non-http image URLs', () => {
    expect(
      mapSchemaOrgRecipe(
        { name: 'Brot', image: 'data:image/png;base64,AAAA' },
        pageUrl,
      ).imageUrl,
    ).toBeNull()
  })
})

describe('plainText', () => {
  it('decodes entities and strips markup', () => {
    expect(plainText('<b>Salz</b> &amp; Pfeffer<br>gemahlen')).toBe(
      'Salz & Pfeffer\ngemahlen',
    )
  })
})

describe('share links of other Cookbook instances', () => {
  const token = 'a'.repeat(21) + '_-' + 'B9'.repeat(10)
  const shareUrl = `https://other-cookbook.example/share/${token}`
  const imageUrl = `https://other-cookbook.example/api/shared-recipe-image?token=${token}`
  const published = toSchemaOrgRecipe(
    {
      name: 'Apfelkuchen',
      subtitle: 'Saftig',
      tags: ['Herbst', 'Obst, frisch'],
      category: '6',
      rating: 4,
      difficulty: 'easy',
      servings: '12 Stücke',
      preparationTime: '30 Min.',
      cookingTime: '1 Std. 5 Min.',
      restTime: '1 Std.',
      ingredients: [
        { name: 'Mehl', amount: '200', unit: '7' },
        { name: 'Äpfel', amount: '3', unit: null },
      ],
      preparations: '<ol><li>Teig rühren.</li><li>Backen.</li></ol>',
      source: 'https://example.com/kuchen',
    },
    { imageUrl },
  )

  it('round-trips the published recipe without the share link', () => {
    const { recipe, imageUrl: image } = mapSchemaOrgRecipe(published, shareUrl)

    expect(image).toBe(imageUrl)
    expect(toRecipeImportDraft(recipe)).toEqual({
      name: 'Apfelkuchen',
      subtitle: 'Saftig',
      tags: ['Herbst', 'Obst, frisch'],
      category: '6',
      rating: null,
      difficulty: null,
      servings: '12 Stücke',
      preparationTime: '30 Min.',
      cookingTime: '1 Std. 5 Min.',
      restTime: null,
      ingredients: [
        { amount: '200', unit: '7', name: 'Mehl' },
        { amount: '3', unit: null, name: 'Äpfel' },
      ],
      preparations: '<ol><li>Teig rühren.</li><li>Backen.</li></ol>',
      source: 'https://example.com/kuchen',
    })
    expect(JSON.stringify(recipe)).not.toContain(token)
  })

  it('leaves the source empty without a web source', () => {
    const { recipe } = mapSchemaOrgRecipe(
      { ...published, isBasedOn: 'javascript:alert(1)' },
      shareUrl,
    )
    expect(recipe.source).toBeNull()
  })

  it('reads comma-separated keywords and ignores unknown categories', () => {
    const { recipe } = mapSchemaOrgRecipe(
      { ...published, keywords: 'Herbst, Obst', recipeCategory: 'Brot' },
      shareUrl,
    )
    expect(recipe.tags).toEqual(['Herbst', 'Obst'])
    expect(recipe.category).toBeNull()
  })

  it('matches category names case-insensitively', () => {
    const { recipe } = mapSchemaOrgRecipe(
      { ...published, recipeCategory: 'kuchen' },
      shareUrl,
    )
    expect(recipe.category).toBe('6')
  })

  it('keeps tags and category empty for other pages', () => {
    const { recipe } = mapSchemaOrgRecipe(published, pageUrl)
    expect(toRecipeImportDraft(recipe)).toMatchObject({
      tags: [],
      category: null,
      source: pageUrl,
    })
  })
})
