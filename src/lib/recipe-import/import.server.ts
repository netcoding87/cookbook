import { maxHtmlBytes, parseImportUrl, safeFetch } from './fetcher.server'
import { importRecipeImage } from './image.server'
import { findJsonLdRecipe } from './json-ld'
import { toRecipeImportDraft } from './mapper'
import { RecipeImportError } from './model'
import { mapSchemaOrgRecipe } from './schema-org'
import { matchLocalShareLink } from './share-link'
import { loadSharedRecipeImport } from './share-source.server'
import type { RecipeImportResult } from './model'

const htmlAccept = 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1'

function decodeHtml(body: Buffer, contentType: string | null) {
  const charset = /charset=["']?([^;"'\s]+)/i.exec(contentType ?? '')?.[1]
  try {
    return new TextDecoder(charset ?? 'utf-8').decode(body)
  } catch {
    return new TextDecoder('utf-8').decode(body)
  }
}

function isHtml(contentType: string | null) {
  if (!contentType) return true
  const type = contentType.split(';')[0].trim().toLowerCase()
  return type === 'text/html' || type === 'application/xhtml+xml'
}

async function importSharedRecipe(token: string | null) {
  const shared = token ? await loadSharedRecipeImport(token) : null
  if (!shared) throw new RecipeImportError('share-unavailable')
  return {
    recipe: toRecipeImportDraft(shared.recipe),
    ...(shared.image ? { image: shared.image } : {}),
    ...(shared.imageFailed ? { imageFailed: true } : {}),
  }
}

async function importRecipePage(url: URL): Promise<RecipeImportResult> {
  const page = await safeFetch(url.href, {
    accept: htmlAccept,
    maxBytes: maxHtmlBytes,
  })
  if (!isHtml(page.contentType)) throw new RecipeImportError('unsupported')
  const node = findJsonLdRecipe(decodeHtml(page.body, page.contentType))
  if (!node) throw new RecipeImportError('unsupported')

  const { recipe, imageUrl } = mapSchemaOrgRecipe(node, page.url)
  const draft = toRecipeImportDraft(recipe)
  const image = imageUrl ? await importRecipeImage(imageUrl) : null
  return {
    recipe: draft,
    ...(image ? { image } : {}),
    ...(imageUrl && !image ? { imageFailed: true } : {}),
  }
}

/** Imports a recipe draft from a share link of this instance or a web page. */
export async function importRecipeFromLink(
  link: string,
  publicOrigin = process.env.BETTER_AUTH_URL,
): Promise<RecipeImportResult> {
  const url = parseImportUrl(link)
  if (!url) throw new RecipeImportError('invalid-url')
  const share = matchLocalShareLink(url, publicOrigin)
  return share ? importSharedRecipe(share.token) : importRecipePage(url)
}
