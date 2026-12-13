import { describe, expect, it } from 'vitest'
import { extractJsonLdBlocks, findJsonLdRecipe } from './json-ld'

function page(...blocks: Array<string>) {
  return `<!doctype html><html><head><title>Rezept</title>${blocks
    .map((block) => `<script type="application/ld+json">${block}</script>`)
    .join('')}</head><body><script>var x = 1</script></body></html>`
}

describe('extractJsonLdBlocks', () => {
  it('collects only JSON-LD script contents', () => {
    expect(
      extractJsonLdBlocks(
        `${page('{"a":1}')}<SCRIPT TYPE="application/ld+json; charset=utf-8">{"b":2}</SCRIPT>`,
      ),
    ).toEqual(['{"a":1}', '{"b":2}'])
  })
})

describe('findJsonLdRecipe', () => {
  it('finds a single recipe object', () => {
    expect(
      findJsonLdRecipe(page('{"@type":"Recipe","name":"Suppe"}')),
    ).toMatchObject({ name: 'Suppe' })
  })

  it('finds a recipe in an array', () => {
    expect(
      findJsonLdRecipe(
        page('[{"@type":"Organization"},{"@type":"Recipe","name":"Kuchen"}]'),
      ),
    ).toMatchObject({ name: 'Kuchen' })
  })

  it('finds a recipe in a graph and with multiple types', () => {
    expect(
      findJsonLdRecipe(
        page(
          JSON.stringify({
            '@context': 'https://schema.org',
            '@graph': [
              { '@type': 'WebPage' },
              { '@type': ['Recipe', 'NewsArticle'], name: 'Salat' },
            ],
          }),
        ),
      ),
    ).toMatchObject({ name: 'Salat' })
  })

  it('accepts full schema.org type URLs', () => {
    expect(
      findJsonLdRecipe(
        page('{"@type":"https://schema.org/Recipe","name":"Brot"}'),
      ),
    ).toMatchObject({ name: 'Brot' })
  })

  it('skips invalid blocks before a valid one', () => {
    expect(
      findJsonLdRecipe(
        page(
          '{invalid',
          '{"@type":"BreadcrumbList"}',
          '{"@type":"Recipe","name":"Eintopf"}',
        ),
      ),
    ).toMatchObject({ name: 'Eintopf' })
  })

  it('resolves references to nodes described elsewhere in the page', () => {
    const imageId = 'https://example.com/lasagne#primaryimage'
    const recipe = findJsonLdRecipe(
      page(
        JSON.stringify({
          '@graph': [
            {
              '@type': 'Recipe',
              name: 'Lasagne',
              image: { '@id': imageId },
              author: [{ '@id': 'https://example.com/#unknown' }],
            },
          ],
        }),
        JSON.stringify({
          '@type': 'ImageObject',
          '@id': imageId,
          url: 'https://img.example.com/lasagne.jpg',
        }),
      ),
    )
    expect(recipe).toMatchObject({
      name: 'Lasagne',
      image: { url: 'https://img.example.com/lasagne.jpg' },
      author: [{ '@id': 'https://example.com/#unknown' }],
    })
  })

  it('returns null without a recipe', () => {
    expect(findJsonLdRecipe(page('{"@type":"Article"}'))).toBeNull()
    expect(findJsonLdRecipe('<html><body>Kein Rezept</body></html>')).toBeNull()
  })
})
