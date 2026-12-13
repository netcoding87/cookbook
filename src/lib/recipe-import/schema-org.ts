import { Parser } from 'htmlparser2'
import { formatIsoDuration } from './duration'
import { parseIngredient } from './ingredients'
import { isShareLinkPath } from './share-link'
import type { JsonLdNode } from './json-ld'
import type { ImportedRecipe } from './model'
import type { RecipeIngredient } from '@/lib/recipe'
import { recipeCategories } from '@/lib/recipe-options'

const maxSubtitleLength = 160

/** Decodes entities and removes markup from structured-data text. */
export function plainText(value: unknown): string {
  if (typeof value === 'number') return String(value)
  if (typeof value !== 'string') return ''
  const parts: Array<string> = []
  const parser = new Parser(
    {
      ontext(text) {
        parts.push(text)
      },
      onopentag(name) {
        if (name === 'br' || name === 'p' || name === 'li') parts.push('\n')
      },
    },
    { decodeEntities: true },
  )
  parser.write(value)
  parser.end()
  return parts
    .join('')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function asArray(value: unknown): Array<unknown> {
  if (value == null) return []
  return Array.isArray(value) ? value : [value]
}

function hasType(node: JsonLdNode, type: string) {
  return asArray(node['@type']).includes(type)
}

function firstText(value: unknown) {
  for (const item of asArray(value)) {
    const text = plainText(item).replace(/\n/g, ' ')
    if (text) return text
  }
  return null
}

function ingredientsFrom(node: JsonLdNode): Array<RecipeIngredient> {
  const values = asArray(node.recipeIngredient ?? node.ingredients)
  return values
    .map((value) => parseIngredient(plainText(value).replace(/\n/g, ' ')))
    .filter((ingredient) => ingredient !== null)
}

function stepText(value: unknown) {
  if (typeof value === 'string') return plainText(value)
  if (typeof value !== 'object' || value === null) return ''
  const step = value as JsonLdNode
  return plainText(step.text) || plainText(step.name)
}

function list(steps: Array<string>) {
  return steps.length
    ? `<ol>${steps.map((step) => `<li>${escapeHtml(step).replace(/\n/g, '<br>')}</li>`).join('')}</ol>`
    : ''
}

function preparationsFrom(value: unknown): string | null {
  if (typeof value === 'string') {
    const text = plainText(value)
    return text
      ? text
          .split('\n')
          .map((line) => `<p>${escapeHtml(line)}</p>`)
          .join('')
      : null
  }

  let html = ''
  let steps: Array<string> = []
  for (const item of asArray(value)) {
    if (
      typeof item === 'object' &&
      item !== null &&
      hasType(item as JsonLdNode, 'HowToSection')
    ) {
      html += list(steps)
      steps = []
      const section = item as JsonLdNode
      const name = plainText(section.name).replace(/\n/g, ' ')
      if (name) html += `<p><strong>${escapeHtml(name)}</strong></p>`
      html += list(
        asArray(section.itemListElement).map(stepText).filter(Boolean),
      )
      continue
    }
    const text = stepText(item)
    if (text) steps.push(text)
  }
  html += list(steps)
  return html || null
}

function imageUrlFrom(value: unknown, pageUrl: string): string | null {
  for (const item of asArray(value)) {
    const candidate =
      typeof item === 'string'
        ? item
        : typeof item === 'object' && item !== null
          ? ((item as JsonLdNode).url ?? (item as JsonLdNode).contentUrl)
          : null
    if (typeof candidate !== 'string') continue
    try {
      const url = new URL(candidate, pageUrl)
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href
    } catch {
      // Try the next image candidate.
    }
  }
  return null
}

function webLink(value: unknown): string | null {
  for (const item of asArray(value)) {
    const candidate =
      typeof item === 'object' && item !== null
        ? (item as JsonLdNode).url
        : item
    if (typeof candidate !== 'string') continue
    try {
      const url = new URL(candidate.trim())
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href
    } catch {
      // Try the next candidate.
    }
  }
  return null
}

function keywordsFrom(value: unknown): Array<string> {
  return asArray(value)
    .flatMap((item) => {
      const text = plainText(item).replace(/\n/g, ' ')
      return typeof item === 'string' && !Array.isArray(value)
        ? text.split(',')
        : [text]
    })
    .map((tag) => tag.trim())
    .filter(Boolean)
}

function categoryFrom(value: unknown): string | null {
  const name = firstText(value)?.toLocaleLowerCase('de')
  if (!name) return null
  return (
    recipeCategories.find(
      (category) => category.name.toLocaleLowerCase('de') === name,
    )?.id ?? null
  )
}

function isShareLink(pageUrl: string) {
  try {
    return isShareLinkPath(new URL(pageUrl))
  } catch {
    return false
  }
}

/**
 * Maps a schema.org `Recipe` node to imported recipe data. Pages that are
 * Cookbook share links keep their tags and category but never become the
 * source, so share tokens stay out of recipe fields.
 */
export function mapSchemaOrgRecipe(
  node: JsonLdNode,
  pageUrl: string,
): { recipe: ImportedRecipe; imageUrl: string | null } {
  const description = plainText(node.description).replace(/\n/g, ' ')
  const shareLink = isShareLink(pageUrl)
  return {
    recipe: {
      ...(shareLink
        ? {
            tags: keywordsFrom(node.keywords),
            category: categoryFrom(node.recipeCategory),
          }
        : {}),
      name: plainText(node.name).replace(/\n/g, ' '),
      subtitle:
        description && description.length <= maxSubtitleLength
          ? description
          : null,
      servings: firstText(node.recipeYield),
      preparationTime: formatIsoDuration(node.prepTime),
      cookingTime: formatIsoDuration(node.cookTime),
      restTime: null,
      ingredients: ingredientsFrom(node),
      preparations: preparationsFrom(node.recipeInstructions),
      source: shareLink ? webLink(node.isBasedOn) : pageUrl,
    },
    imageUrl: imageUrlFrom(node.image, pageUrl),
  }
}
