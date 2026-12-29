// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fixtures } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { baseStyle } from '@/test/styles'
import { AboutPage } from './AboutPage'
import type { JsonBodyType } from 'msw'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function renderAboutPage() {
  render(
    <ChakraProvider value={defaultSystem}>
      <AboutPage />
    </ChakraProvider>,
  )
  return userEvent.setup()
}

function answerChangelog(changelog: JsonBodyType) {
  server.use(
    http.get('*/about/changelog.json', () => HttpResponse.json(changelog)),
  )
}

/** Answers the software inventory and counts its requests. */
function answerInventory(response: () => Response | Promise<Response>) {
  const requests = { count: 0 }
  server.use(
    http.get('*/about/sbom.json', () => {
      requests.count += 1
      return response()
    }),
  )
  return requests
}

function makeChangelogEntries(start: number, count: number) {
  return Array.from({ length: count }, (_, index) => {
    const number = start + index
    return {
      sha: `change-${number}`,
      subject: `feat: change ${number}`,
      type: 'feat' as const,
    }
  })
}

describe('AboutPage runtime information', () => {
  it('shows the configured recognition model with the build information', async () => {
    server.use(
      http.get('*/api/about', () =>
        HttpResponse.json({ recognitionModel: 'vision-model' }),
      ),
    )
    renderAboutPage()

    const label = await screen.findByText('Fotoerkennung')
    expect(label.parentElement).toHaveTextContent('Fotoerkennungvision-model')
    expect(screen.getByText(fixtures.version.commit)).toBeInTheDocument()
  })

  it('omits the recognition entry while recognition is not configured', async () => {
    renderAboutPage()

    expect(await screen.findByText(fixtures.version.commit)).toBeInTheDocument()
    expect(screen.queryByText('Fotoerkennung')).not.toBeInTheDocument()
  })

  it('offers a retry when the runtime information cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    server.use(
      http.get('*/api/about', () =>
        HttpResponse.json({ error: 'nope' }, { status: 401 }),
      ),
    )
    renderAboutPage()

    expect(
      await screen.findByText('Die Transparenzdaten sind nicht verfügbar.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Erneut versuchen' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Fotoerkennung')).not.toBeInTheDocument()
  })

  it('reports unavailable transparency data and retries it in place', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)
    const unavailable = () => new HttpResponse(null, { status: 503 })
    server.use(
      http.get('*/about/version.json', unavailable),
      http.get('*/about/changelog.json', unavailable),
      http.get('*/api/about', unavailable),
    )
    const user = renderAboutPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Die Transparenzdaten sind nicht verfügbar.',
    )
    expect(consoleError).toHaveBeenCalledWith(
      'Cookbook About page data could not be loaded:',
      expect.any(Error),
    )

    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: 'Erneut versuchen' }))

    expect(
      await screen.findByRole('heading', { name: 'Version' }),
    ).toBeVisible()
    expect(screen.getByText(fixtures.version.version)).toBeVisible()
  })

  it('shows spinners while transparency data and the inventory load', async () => {
    let releaseMetadata: () => void = () => {}
    let releaseInventory: () => void = () => {}
    const metadata = new Promise<void>((resolve) => {
      releaseMetadata = resolve
    })
    const inventory = new Promise<void>((resolve) => {
      releaseInventory = resolve
    })
    server.use(
      http.get('*/about/version.json', async () => {
        await metadata
        return HttpResponse.json(fixtures.version)
      }),
    )
    answerInventory(async () => {
      await inventory
      return HttpResponse.json({ bomFormat: 'CycloneDX', components: [] })
    })
    const user = renderAboutPage()

    const pageStatus = screen
      .getByText('Transparenzdaten werden geladen …')
      .closest('[role="status"]')
    expect(pageStatus).not.toBeNull()
    expect(pageStatus?.querySelector('.chakra-spinner')).not.toBeNull()
    await act(() => releaseMetadata())
    await screen.findByText(fixtures.version.version)
    expect(
      screen.queryByText('Transparenzdaten werden geladen …'),
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Abhängigkeiten anzeigen' }),
    )
    const sectionText = screen.getByText('Abhängigkeiten werden geladen …')
    expect(sectionText).toBeVisible()
    const sectionStatus = sectionText.closest('[role="status"]')
    expect(sectionStatus?.querySelector('.chakra-spinner')).not.toBeNull()
    expect(screen.getByText(fixtures.version.version)).toBeVisible()
    await act(() => releaseInventory())
    expect(
      await screen.findByText('Keine Abhängigkeiten gefunden.'),
    ).toBeVisible()
  })
})

describe('AboutPage changelog', () => {
  it('displays the build version and dated functionality changes', async () => {
    answerChangelog([
      {
        date: '2026-12-07',
        entries: [
          {
            sha: '1234567',
            subject: 'feat: add build information',
            type: 'feat',
          },
        ],
      },
    ])
    renderAboutPage()

    expect(await screen.findByText(fixtures.version.version)).toBeVisible()
    expect(screen.getByText(fixtures.version.commit)).toBeVisible()
    const dateHeading = screen.getByRole('heading', {
      level: 3,
      name: '2026-12-07',
    })
    expect(dateHeading).toBeVisible()
    expect(baseStyle(dateHeading)).toMatchObject({
      'font-size': 'var(--chakra-font-sizes-sm)',
    })
    const entry = screen.getByText('feat: add build information')
    expect(entry).toBeVisible()
    expect(baseStyle(entry)).toMatchObject({
      color: 'var(--chakra-colors-fg-muted)',
      'font-size': 'var(--chakra-font-sizes-sm)',
    })
    expect(
      screen.getByText(
        /Diese Liste zeigt alle als Funktionserweiterung oder Fehlerbehebung markierten Commits/,
      ),
    ).toBeVisible()
    const separator = screen.getByRole('separator')
    expect(separator).toBeVisible()
    expect(baseStyle(separator)).toMatchObject({
      'margin-bottom': 'var(--chakra-spacing-4)',
    })
    expect(baseStyle(separator.parentElement!)).toMatchObject({
      gap: 'var(--chakra-spacing-5)',
    })
    expect(
      screen.getByText(
        /Das Inventar umfasst alle im Lockfile erfassten direkten und transitiven Pakete/,
      ),
    ).toBeVisible()
  })

  it('initially shows 10 changelog entries and reveals older entries in batches', async () => {
    answerChangelog([
      { date: '2026-12-07', entries: makeChangelogEntries(1, 7) },
      { date: '2026-12-06', entries: makeChangelogEntries(8, 9) },
      { date: '2026-12-05', entries: makeChangelogEntries(17, 9) },
    ])
    const user = renderAboutPage()

    expect(await screen.findByText('feat: change 1')).toBeVisible()
    expect(screen.getByText('feat: change 10')).toBeVisible()
    expect(screen.queryByText('feat: change 11')).not.toBeInTheDocument()
    expect(screen.queryByText('feat: change 17')).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Ältere Änderungen anzeigen' }),
    )
    expect(await screen.findByText('feat: change 20')).toBeVisible()
    expect(screen.queryByText('feat: change 21')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Ältere Änderungen anzeigen' }),
    ).toBeVisible()

    await user.click(
      screen.getByRole('button', { name: 'Ältere Änderungen anzeigen' }),
    )
    expect(await screen.findByText('feat: change 25')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Ältere Änderungen anzeigen' }),
    ).not.toBeInTheDocument()
  })

  it('shows an empty state when the changelog has no matching commits', async () => {
    renderAboutPage()

    expect(await screen.findByText('Keine Änderungen vorhanden.')).toBeVisible()
  })
})

describe('AboutPage software inventory', () => {
  it('loads and displays all software components and available licenses on demand', async () => {
    const requests = answerInventory(() =>
      HttpResponse.json({
        bomFormat: 'CycloneDX',
        components: [
          {
            licenses: [{ license: { id: 'MIT' } }],
            name: '@tanstack/react-router',
            version: '1.2.3',
          },
          { name: 'unlicensed-package', version: '4.5.6' },
          ...Array.from({ length: 10 }, (_, index) => ({
            name: `transitive-package-${index + 1}`,
            version: '1.0.0',
          })),
        ],
      }),
    )
    const user = renderAboutPage()

    await screen.findByText(fixtures.version.version)
    expect(requests.count).toBe(0)
    await user.click(
      screen.getByRole('button', { name: 'Abhängigkeiten anzeigen' }),
    )

    expect(
      await screen.findByText('@tanstack/react-router@1.2.3'),
    ).toBeVisible()
    expect(screen.getByText('unlicensed-package@4.5.6')).toBeVisible()
    expect(screen.getByText(/MIT/)).toBeVisible()
    expect(screen.getAllByText(/Lizenz nicht verfügbar/)).toHaveLength(11)
    expect(screen.getByText('12 Komponenten')).toBeVisible()
    expect(screen.getByText('transitive-package-10@1.0.0')).toBeVisible()
    expect(requests.count).toBe(1)
  })

  it('shows an empty state when the software inventory has no components', async () => {
    const user = renderAboutPage()
    await user.click(
      await screen.findByRole('button', { name: 'Abhängigkeiten anzeigen' }),
    )

    expect(
      await screen.findByText('Keine Abhängigkeiten gefunden.'),
    ).toBeVisible()
  })

  it('reports when the software inventory asset cannot be loaded', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)
    answerInventory(() => new HttpResponse(null, { status: 503 }))
    const user = renderAboutPage()
    await user.click(
      await screen.findByRole('button', { name: 'Abhängigkeiten anzeigen' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Die Abhängigkeitsliste ist nicht verfügbar.',
    )
    expect(
      screen.getByRole('button', { name: 'Erneut versuchen' }),
    ).toBeVisible()
    expect(consoleError).toHaveBeenCalledWith(
      'Cookbook software inventory could not be loaded:',
      expect.any(Error),
    )
  })
})
