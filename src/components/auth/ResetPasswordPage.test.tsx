// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { server } from '@/test/msw/server'
import { ResetPasswordPage } from './ResetPasswordPage'

afterEach(cleanup)

function renderResetPasswordPage(token: string | null) {
  return render(
    <ChakraProvider value={defaultSystem}>
      <ResetPasswordPage token={token} />
    </ChakraProvider>,
  )
}

/** Answers the reset endpoint and records the submitted bodies. */
function answerResetPassword(response: () => Response) {
  const requests: Array<unknown> = []
  server.use(
    http.post('*/api/auth/reset-password', async ({ request }) => {
      requests.push(await request.json())
      return response()
    }),
  )
  return requests
}

async function submitPasswords(password: string, confirmation: string) {
  const user = userEvent.setup()
  const passwordInput = screen.getByLabelText('Neues Passwort')
  const confirmationInput = screen.getByLabelText('Neues Passwort bestätigen')
  await user.clear(passwordInput)
  await user.type(passwordInput, password)
  await user.clear(confirmationInput)
  await user.type(confirmationInput, confirmation)
  await user.click(
    screen.getByRole('button', { name: 'Passwort zurücksetzen' }),
  )
}

describe('ResetPasswordPage', () => {
  it('validates and submits a new password from a reset link', async () => {
    const requests = answerResetPassword(() =>
      HttpResponse.json({ status: true }),
    )
    renderResetPasswordPage('reset-token')

    await submitPasswords('Password123', 'Different123')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Die Passwörter müssen übereinstimmen.',
    )
    expect(requests).toHaveLength(0)

    await submitPasswords('Password123', 'Password123')
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Dein Passwort wurde zurückgesetzt.',
    )
    expect(requests).toEqual([
      { newPassword: 'Password123', token: 'reset-token' },
    ])
    expect(screen.getByRole('link', { name: 'Zur Anmeldung' })).toHaveAttribute(
      'href',
      '/',
    )
  })

  it('offers a new link for missing or rejected reset tokens', async () => {
    const app = renderResetPasswordPage(null)
    expect(screen.getByRole('alert')).toHaveTextContent('ungültig, abgelaufen')
    expect(
      screen.getByRole('link', { name: 'Neuen Link anfordern' }),
    ).toHaveAttribute('href', '/forgot-password')
    app.unmount()

    answerResetPassword(() =>
      HttpResponse.json(
        { code: 'INVALID_TOKEN', message: 'Invalid token' },
        { status: 400 },
      ),
    )
    renderResetPasswordPage('expired-token')
    await submitPasswords('Password123', 'Password123')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ungültig, abgelaufen',
    )
    expect(
      screen.getByRole('link', { name: 'Neuen Link anfordern' }),
    ).toBeVisible()
  })

  it('reports password policy and reset service failures', async () => {
    const requests = answerResetPassword(() => HttpResponse.error())
    renderResetPasswordPage('reset-token')

    await submitPasswords('weak', 'weak')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Passwort erfüllt nicht alle Anforderungen.',
    )
    expect(requests).toHaveLength(0)

    await submitPasswords('Password123', 'Password123')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Der Authentifizierungsdienst ist nicht erreichbar.',
    )
    expect(requests).toHaveLength(1)
  })
})
