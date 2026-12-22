import { recipeUnits } from '@/lib/recipe-options'
import type { RecipeIngredient } from '@/lib/recipe'

type UnitName = (typeof recipeUnits)[number]['name']

const unitAliases: Record<UnitName, Array<string>> = {
  B: ['becher'],
  Bl: ['blatt', 'blätter'],
  Bd: ['bund', 'bunde'],
  Dose: ['dosen', 'ds'],
  EL: ['esslöffel', 'eßlöffel'],
  g: ['gr', 'gramm'],
  kg: ['kilo', 'kilogramm'],
  l: ['liter', 'ltr'],
  ml: ['milliliter'],
  Msp: ['messerspitze', 'messerspitzen'],
  Pk: ['pck', 'pkg', 'pckg', 'päckchen', 'packung', 'packungen'],
  Prise: ['prisen'],
  St: ['stk', 'stück'],
  Stange: ['stangen'],
  Tas: ['tasse', 'tassen'],
  TL: ['teelöffel'],
  Würfel: [],
}

const unitIdsByAlias = new Map<string, string>()
for (const unit of recipeUnits) {
  unitIdsByAlias.set(unit.name.toLowerCase(), unit.id)
  for (const alias of unitAliases[unit.name]) {
    unitIdsByAlias.set(alias, unit.id)
  }
}

const fraction = '[½¼¾⅓⅔⅛⅜⅝⅞]'
const number = [
  String.raw`\d+\s+\d+/\d+`,
  String.raw`\d+/\d+`,
  String.raw`\d+(?:[.,]\d+)?(?:\s*${fraction})?`,
  fraction,
].join('|')
const amountPattern = new RegExp(
  String.raw`^((?:${number})(?:\s*[-–]\s*(?:${number}))?)(?=\s|[^\d\s.,/]|$)\s*(.*)$`,
  'u',
)

function findUnitId(word: string) {
  return unitIdsByAlias.get(word.toLowerCase().replace(/\.$/, ''))
}

/** Splits German ingredient text into amount, predefined unit, and name. */
export function parseIngredient(value: string): RecipeIngredient | null {
  const normalized = value.replace(/\s+/g, ' ').trim()
  if (!normalized) return null
  const fallback = { name: normalized, amount: null, unit: null }

  const match = amountPattern.exec(normalized)
  if (!match) return fallback
  const amount = match[1].trim()
  const rest = match[2].trim()
  if (!rest) return fallback

  const [firstWord, ...remaining] = rest.split(' ')
  const unit = findUnitId(firstWord)
  if (unit) {
    const name = remaining.join(' ').trim()
    return name ? { name, amount, unit } : fallback
  }
  return { name: rest, amount, unit: null }
}
