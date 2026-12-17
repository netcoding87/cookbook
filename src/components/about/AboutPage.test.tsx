// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AboutPage } from './AboutPage'

const version = { buildDate: '2026-12-17', commit: 'abc1234', version: '1' }

let runtimeResponse: Response

beforeEach(() => {
  runtimeResponse = Response.json({ recognitionModel: 'vision-model' })
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/about/version.json')
        return Promise.resolve(Response.json(version))
      if (url === '/about/changelog.json')
        return Promise.resolve(Response.json([]))
      if (url === '/api/about') return Promise.resolve(runtimeResponse)
      return Promise.reject(new Error(`Unexpected request: ${url}`))
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function renderAboutPage() {
  return render(
    <ChakraProvider value={defaultSystem}>
      <AboutPage />
    </ChakraProvider>,
  )
}

it('shows the configured recognition model with the build information', async () => {
  renderAboutPage()

  const label = await screen.findByText('Fotoerkennung')
  expect(label.parentElement).toHaveTextContent('Fotoerkennungvision-model')
  expect(screen.getByText('abc1234')).toBeInTheDocument()
})

it('omits the recognition entry while recognition is not configured', async () => {
  runtimeResponse = Response.json({ recognitionModel: null })
  renderAboutPage()

  expect(await screen.findByText('abc1234')).toBeInTheDocument()
  expect(screen.queryByText('Fotoerkennung')).not.toBeInTheDocument()
})

it('offers a retry when the runtime information cannot be loaded', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  runtimeResponse = Response.json({ error: 'nope' }, { status: 401 })
  renderAboutPage()

  expect(
    await screen.findByText('Die Transparenzdaten sind nicht verfügbar.'),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('button', { name: 'Erneut versuchen' }),
  ).toBeInTheDocument()
  expect(screen.queryByText('Fotoerkennung')).not.toBeInTheDocument()
})
