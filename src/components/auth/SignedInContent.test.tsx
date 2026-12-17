// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { SignedInContent } from './SignedInContent'
import { renderPage } from '@/test/render'
import { server } from '@/test/msw/server'

// The real scope would start a shape stream; the shell only owns its
// lifecycle, which RecipeScopeContext.test covers.
vi.mock('@/db/collections', () => ({
  createRecipeScope: () => ({ dispose: () => Promise.resolve() }),
}))

afterAll(() => {
  vi.unstubAllGlobals()
})

beforeEach(() => {
  server.use(
    http.get('*/api/avatar', () => new HttpResponse(null, { status: 404 })),
  )
})

afterEach(cleanup)

function renderSignedInContent(path = '/') {
  return renderPage(
    <SignedInContent
      email="alex@example.com"
      image={null}
      onAccountDeleted={vi.fn()}
      onPasswordChange={vi.fn()}
      passwordChanged={false}
      sessionId="test-session"
    >
      <p>Page content</p>
    </SignedInContent>,
    { path },
  )
}

describe('SignedInContent', () => {
  it.each([
    ['new', '/new', 'Rezept anlegen'],
    ['edit', '/recipe-id/edit', 'Rezept bearbeiten'],
    ['settings', '/settings', 'Einstellungen'],
    ['about', '/about', 'Über Cookbook'],
  ])(
    'shows the %s route title in the signed-in shell',
    async (_page, path, title) => {
      await renderSignedInContent(path)

      expect(
        await screen.findByRole('heading', { level: 1, name: title }),
      ).toBeVisible()
      expect(screen.getByText('Page content')).toBeVisible()
    },
  )

  it('opens and dismisses the avatar menu with the keyboard', async () => {
    const { user } = await renderSignedInContent()
    const menuButton = screen.getByRole('button', { name: 'Benutzermenü' })
    menuButton.focus()
    await user.keyboard('{Enter}')
    expect(
      await screen.findByRole('menuitem', { name: 'Einstellungen' }),
    ).toBeVisible()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(menuButton).toHaveFocus())
  })

  it('reports sign-out failures from the avatar menu', async () => {
    server.use(
      http.post('*/api/auth/sign-out', () =>
        HttpResponse.json(
          { code: 'UNEXPECTED_ERROR', message: 'Unexpected error' },
          { status: 500 },
        ),
      ),
    )
    const { user } = await renderSignedInContent()
    await user.click(screen.getByRole('button', { name: 'Benutzermenü' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Abmelden' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Abmeldung ist fehlgeschlagen',
    )
    expect(screen.getByText('Page content')).toBeVisible()
  })
})
