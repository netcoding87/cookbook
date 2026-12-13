import { Parser } from 'htmlparser2'

export type JsonLdNode = Record<string, unknown>

function isJsonLdScript(attributes: Record<string, string>) {
  return (
    'type' in attributes &&
    attributes.type.split(';')[0].trim().toLowerCase() === 'application/ld+json'
  )
}

/** Returns the text of every `<script type="application/ld+json">` block. */
export function extractJsonLdBlocks(html: string): Array<string> {
  const blocks: Array<string> = []
  let current: Array<string> | null = null
  const parser = new Parser(
    {
      onopentag(name, attributes) {
        if (name === 'script' && isJsonLdScript(attributes)) current = []
      },
      ontext(text) {
        current?.push(text)
      },
      onclosetag(name) {
        if (name === 'script' && current) {
          blocks.push(current.join(''))
          current = null
        }
      },
    },
    { decodeEntities: false, lowerCaseTags: true },
  )
  parser.write(html)
  parser.end()
  return blocks
}

function isRecipeType(type: unknown): boolean {
  if (Array.isArray(type)) return type.some(isRecipeType)
  return (
    typeof type === 'string' &&
    (type === 'Recipe' || /^https?:\/\/schema\.org\/Recipe$/.test(type))
  )
}

function findRecipe(value: unknown): JsonLdNode | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const recipe = findRecipe(item)
      if (recipe) return recipe
    }
    return null
  }
  if (typeof value !== 'object' || value === null) return null
  const node = value as JsonLdNode
  if (isRecipeType(node['@type'])) return node
  return '@graph' in node ? findRecipe(node['@graph']) : null
}

function isNode(value: unknown): value is JsonLdNode {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Indexes every node that has an `@id` and content beyond it. */
function collectIdentifiedNodes(
  value: unknown,
  index: Map<string, JsonLdNode>,
  depth = 0,
) {
  if (depth > 20) return
  if (Array.isArray(value)) {
    for (const item of value) collectIdentifiedNodes(item, index, depth + 1)
    return
  }
  if (!isNode(value)) return
  const id = value['@id']
  if (typeof id === 'string' && Object.keys(value).length > 1 && !index.has(id))
    index.set(id, value)
  for (const item of Object.values(value))
    collectIdentifiedNodes(item, index, depth + 1)
}

function resolveReference(value: unknown, index: Map<string, JsonLdNode>) {
  if (
    isNode(value) &&
    typeof value['@id'] === 'string' &&
    Object.keys(value).length === 1
  )
    return index.get(value['@id']) ?? value
  return value
}

/**
 * Replaces `{ "@id": ... }` references in the recipe's own properties, such
 * as an image described elsewhere in the page's graph, with the full node.
 */
function resolveReferences(
  recipe: JsonLdNode,
  index: Map<string, JsonLdNode>,
): JsonLdNode {
  return Object.fromEntries(
    Object.entries(recipe).map(([key, value]) => [
      key,
      Array.isArray(value)
        ? value.map((item) => resolveReference(item, index))
        : resolveReference(value, index),
    ]),
  )
}

/** Finds the first schema.org `Recipe` node in a page's JSON-LD blocks. */
export function findJsonLdRecipe(html: string): JsonLdNode | null {
  const documents: Array<unknown> = []
  for (const block of extractJsonLdBlocks(html)) {
    try {
      documents.push(JSON.parse(block))
    } catch {
      // Skip invalid blocks and keep looking.
    }
  }
  for (const document of documents) {
    const recipe = findRecipe(document)
    if (!recipe) continue
    const index = new Map<string, JsonLdNode>()
    collectIdentifiedNodes(documents, index)
    return resolveReferences(recipe, index)
  }
  return null
}
