// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsPage } from './SettingsPage'
import type { SignedInState } from '@/components/auth/SignedInContext'
import { SignedInContext } from '@/components/auth/SignedInContext'
import { server } from '@/test/msw/server'

type DeletionRequest = { body: unknown; headers: Record<string, string> }

beforeEach(() => {
  server.use(
    http.get('*/api/account/password', () =>
      HttpResponse.json({ hasPassword: true }),
    ),
  )
})

afterEach(cleanup)

function renderSettingsPage() {
  const onAccountDeleted = vi.fn()
  const signedIn: SignedInState = {
    avatar: {
      loading: false,
      remove: vi.fn(),
      save: vi.fn(),
      sessionId: 'test-session',
      url: null,
    },
    email: 'alex@example.com',
    image: null,
    onAccountDeleted,
    onPasswordChange: vi.fn(),
    passwordChanged: false,
    sessionId: 'test-session',
  }
  render(
    <ChakraProvider value={defaultSystem}>
      <SignedInContext.Provider value={signedIn}>
        <SettingsPage />
      </SignedInContext.Provider>
    </ChakraProvider>,
  )
  return { onAccountDeleted, user: userEvent.setup() }
}

/** Answers the account deletion endpoint and records its requests. */
function answerDeletion(response: () => Response) {
  const requests: Array<DeletionRequest> = []
  server.use(
    http.post('*/api/auth/delete-user', async ({ request }) => {
      requests.push({
        body: await request.json(),
        headers: Object.fromEntries(request.headers),
      })
      return response()
    }),
  )
  return requests
}

describe('SettingsPage account deletion', () => {
  it('requires explicit confirmation before requesting account deletion', async () => {
    const requests = answerDeletion(() =>
      HttpResponse.json({ success: true, notificationSent: true }),
    )
    const { onAccountDeleted, user } = renderSettingsPage()

    expect(
      screen.getByRole('textbox', { name: 'E-Mail-Adresse' }),
    ).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Konto löschen' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(requests).toHaveLength(0)
    expect(dialog).toBeVisible()
    expect(dialog).toHaveTextContent('kann nicht rückgängig gemacht werden')
    expect(dialog).toHaveTextContent('Gib bitte deine E-Mail-Adresse ein')
    expect(
      within(dialog).queryByText('alex@example.com'),
    ).not.toBeInTheDocument()
    const confirm = screen.getByRole('button', {
      name: 'Konto endgültig löschen',
    })
    expect(confirm).toBeDisabled()
    const confirmation = screen.getByLabelText('E-Mail-Adresse zur Bestätigung')
    await user.type(confirmation, 'wrong@example.com')
    expect(confirm).toBeDisabled()
    await user.clear(confirmation)
    await user.type(confirmation, 'alex@example.com')

    await user.click(confirm)

    await vi.waitFor(() => expect(onAccountDeleted).toHaveBeenCalledWith(true))
    expect(requests).toEqual([
      {
        body: { confirmationEmail: 'alex@example.com' },
        headers: expect.objectContaining({
          'content-type': 'application/json',
          'x-cookbook-session': 'test-session',
        }),
      },
    ])
  })

  it('reports an account deletion request failure in settings', async () => {
    answerDeletion(() =>
      HttpResponse.json({ code: 'SESSION_EXPIRED' }, { status: 400 }),
    )
    const { onAccountDeleted, user } = renderSettingsPage()

    await user.click(screen.getByRole('button', { name: 'Konto löschen' }))
    await user.type(
      await screen.findByLabelText('E-Mail-Adresse zur Bestätigung'),
      'alex@example.com',
    )
    await user.click(
      screen.getByRole('button', { name: 'Konto endgültig löschen' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bitte melde dich erneut an',
    )
    expect(onAccountDeleted).not.toHaveBeenCalled()
  })
})
