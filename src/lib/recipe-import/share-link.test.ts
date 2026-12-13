import { describe, expect, it } from 'vitest'
import { isShareLinkPath, matchLocalShareLink } from './share-link'

const origin = 'https://cookbook.example.com'
const token = 'a'.repeat(21) + '_-' + 'B9'.repeat(10)

function match(link: string, publicOrigin: string | undefined = origin) {
  return matchLocalShareLink(new URL(link), publicOrigin)
}

describe('matchLocalShareLink', () => {
  it('returns the token of a local share link', () => {
    expect(token).toHaveLength(43)
    expect(match(`${origin}/share/${token}`)).toEqual({ token })
    expect(match(`${origin}/share/${token}/?utm=x#top`)).toEqual({ token })
    expect(match(`${origin}/share/${token}`, `${origin}/`)).toEqual({ token })
  })

  it('ignores links of other origins', () => {
    expect(match(`https://other.example.com/share/${token}`)).toBeNull()
    expect(match(`http://cookbook.example.com/share/${token}`)).toBeNull()
    expect(match(`${origin}:8443/share/${token}`)).toBeNull()
  })

  it('ignores other paths', () => {
    expect(match(`${origin}/`)).toBeNull()
    expect(match(`${origin}/new`)).toBeNull()
    expect(match(`${origin}/share/${token}/extra`)).toBeNull()
  })

  it('reports malformed tokens of local share links', () => {
    expect(match(`${origin}/share/abc`)).toEqual({ token: null })
    expect(match(`${origin}/share/`)).toEqual({ token: null })
  })

  it('ignores links without a configured origin', () => {
    expect(
      matchLocalShareLink(new URL(`${origin}/share/${token}`), undefined),
    ).toBeNull()
    expect(match(`${origin}/share/${token}`, 'not a url')).toBeNull()
  })
})

describe('isShareLinkPath', () => {
  it('recognizes share links of any origin', () => {
    expect(
      isShareLinkPath(new URL(`https://other.example/share/${token}`)),
    ).toBe(true)
    expect(isShareLinkPath(new URL(`${origin}/share/${token}/`))).toBe(true)
  })

  it('ignores other paths and malformed tokens', () => {
    expect(isShareLinkPath(new URL('https://other.example/share/abc'))).toBe(
      false,
    )
    expect(
      isShareLinkPath(new URL(`https://other.example/x/share/${token}`)),
    ).toBe(false)
  })
})
