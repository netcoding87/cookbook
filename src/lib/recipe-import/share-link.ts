import { shareTokenSchema } from '@/lib/share-token'

const sharePathPattern = /^\/share\/([^/]*)\/?$/

/**
 * Recognizes share links of this Cookbook instance. Returns null for other
 * links, or the token (null if malformed) for a local share link.
 */
export function matchLocalShareLink(
  url: URL,
  publicOrigin: string | undefined,
): { token: string | null } | null {
  if (!publicOrigin) return null
  let origin: string
  try {
    origin = new URL(publicOrigin).origin
  } catch {
    return null
  }
  if (url.origin !== origin) return null
  const match = sharePathPattern.exec(url.pathname)
  if (!match) return null
  const token = shareTokenSchema.safeParse(match[1])
  return { token: token.success ? token.data : null }
}

/** Recognizes Cookbook share links of any instance by their path. */
export function isShareLinkPath(url: URL) {
  const match = sharePathPattern.exec(url.pathname)
  return Boolean(match && shareTokenSchema.safeParse(match[1]).success)
}
