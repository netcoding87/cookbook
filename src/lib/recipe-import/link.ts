/** Parses a link the import may request, or returns null if not allowed. */
export function parseImportUrl(value: string, base?: string): URL | null {
  let url: URL
  try {
    url = new URL(value.trim(), base)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.username || url.password || !url.hostname) return null
  return url
}
