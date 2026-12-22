import { Parser } from 'htmlparser2'
import { recipeCategories, recipeUnits } from '@/lib/recipe-options'
import type { Recipe } from '@/lib/recipe'

const durationPart =
  /(\d+(?:[.,]\d+)?)\s*(tage?n?|d|std\.?|stunden?|h|min\.?|minuten?)(?=\s|$)/giy

/**
 * Reads a readable German duration such as `1 Std. 30 Min.` or `45 Minuten`
 * as an ISO 8601 duration. Returns null for anything ambiguous.
 */
export function parseGermanDuration(value: string | null | undefined) {
  const text = value
    ?.trim()
    .replace(/^(?:ca\.|circa|etwa)\s*/i, '')
    .trim()
  if (!text) return null

  let minutes = 0
  durationPart.lastIndex = 0
  while (durationPart.lastIndex < text.length) {
    const match = durationPart.exec(text)
    if (!match) return null
    const amount = Number(match[1].replace(',', '.'))
    const unit = match[2].toLowerCase()
    minutes +=
      unit.startsWith('t') || unit === 'd'
        ? amount * 24 * 60
        : unit.startsWith('s') || unit === 'h'
          ? amount * 60
          : amount
    const rest = /^\s*/.exec(text.slice(durationPart.lastIndex))
    durationPart.lastIndex += rest?.[0].length ?? 0
  }

  const total = Math.round(minutes)
  if (total <= 0) return null
  const days = Math.floor(total / (24 * 60))
  const hours = Math.floor((total % (24 * 60)) / 60)
  const rest = total % 60
  const time = `${hours ? `${hours}H` : ''}${rest ? `${rest}M` : ''}`
  return `P${days ? `${days}D` : ''}${time ? `T${time}` : ''}`
}

function ingredientText(
  ingredient: NonNullable<Recipe['ingredients']>[number],
) {
  const unit = recipeUnits.find((item) => item.id === ingredient.unit)?.name
  return [ingredient.amount?.trim(), unit, ingredient.name.trim()]
    .filter(Boolean)
    .join(' ')
}

const blockTags = new Set(['p', 'li'])

/** Splits preparation HTML into plain-text steps, one per paragraph or item. */
export function preparationSteps(html: string | null | undefined) {
  const steps: Array<string> = []
  let buffer = ''
  let depth = 0
  const flush = () => {
    for (const line of buffer.split('\n')) {
      const text = line.replace(/\s+/g, ' ').trim()
      if (text) steps.push(text)
    }
    buffer = ''
  }
  const parser = new Parser(
    {
      onopentag(name) {
        if (!blockTags.has(name)) {
          if (name === 'br') buffer += depth ? ' ' : '\n'
          return
        }
        if (depth === 0) flush()
        depth += 1
      },
      onclosetag(name) {
        if (!blockTags.has(name) || depth === 0) return
        depth -= 1
        if (depth === 0) flush()
      },
      ontext(text) {
        buffer += text
      },
    },
    { decodeEntities: true },
  )
  parser.write(html ?? '')
  parser.end()
  flush()
  return steps
}

function webLink(value: string | null | undefined) {
  if (!value) return null
  try {
    const url = new URL(value.trim())
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? url.href
      : null
  } catch {
    return null
  }
}

export type SchemaOrgRecipe = Record<string, unknown>

/** Maps a stored recipe to schema.org `Recipe` data for publication. */
export function toSchemaOrgRecipe(
  recipe: Omit<Recipe, 'id'>,
  { imageUrl }: { imageUrl?: string | null } = {},
): SchemaOrgRecipe {
  const category = recipeCategories.find(
    (item) => item.id === recipe.category,
  )?.name
  const ingredients = (recipe.ingredients ?? [])
    .map(ingredientText)
    .filter(Boolean)
  const steps = preparationSteps(recipe.preparations)
  const tags = (recipe.tags ?? []).map((tag) => tag.trim()).filter(Boolean)
  const entries: Array<[string, unknown]> = [
    ['@context', 'https://schema.org'],
    ['@type', 'Recipe'],
    ['name', recipe.name],
    ['description', recipe.subtitle?.trim() || null],
    ['image', imageUrl ?? null],
    ['recipeCategory', category ?? null],
    ['keywords', tags.length ? tags : null],
    ['recipeYield', recipe.servings?.trim() || null],
    ['prepTime', parseGermanDuration(recipe.preparationTime)],
    ['cookTime', parseGermanDuration(recipe.cookingTime)],
    ['recipeIngredient', ingredients.length ? ingredients : null],
    [
      'recipeInstructions',
      steps.length
        ? steps.map((text) => ({ '@type': 'HowToStep', text }))
        : null,
    ],
    ['isBasedOn', webLink(recipe.source)],
  ]
  return Object.fromEntries(entries.filter(([, value]) => value != null))
}

/** Serializes JSON for an inline script element without closing it early. */
export function serializeJsonLd(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}
