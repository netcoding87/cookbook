import { HttpResponse, http } from 'msw'

/**
 * Default happy-path answers of the application's own HTTP endpoints for
 * unit and component tests. Paths start with `*` so they match both the
 * jsdom origin and absolute URLs. Tests override them per case with
 * `server.use(...)`.
 */
export const fixtures = {
  version: {
    buildDate: '2026-12-17',
    commit: 'abc1234',
    version: '2026-12-17 (abc1234)',
  },
}

export const handlers = [
  http.get('*/about/version.json', () => HttpResponse.json(fixtures.version)),
  http.get('*/about/changelog.json', () => HttpResponse.json([])),
  http.get('*/about/sbom.json', () =>
    HttpResponse.json({ bomFormat: 'CycloneDX', components: [] }),
  ),
  http.get('*/api/about', () => HttpResponse.json({ recognitionModel: null })),
]
