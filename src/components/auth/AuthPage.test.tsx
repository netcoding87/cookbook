// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toaster, toaster } from '@/components/ui/toaster'
import { server } from '@/test/msw/server'
import { findToast, queryToasts } from '@/test/render'
import { AuthPage } from './AuthPage'

afterEach(cleanup)

function renderAuthPage() {
  toaster.remove()
  render(
    <ChakraProvider value={defaultSystem}>
      <AuthPage />
      <Toaster />
    </ChakraProvider>,
  )
  return userEvent.setup()
}

/**
 * Answers a POST endpoint of the authentication API with the given
 * responses in turn (the last one repeats) and records the request bodies.
 */
function answerAuth(path: string, ...responses: Array<() => Response>) {
  const requests: Array<unknown> = []
  server.use(
    http.post(`*/api/auth/${path}`, async ({ request }) => {
      requests.push(await request.json())
      const respond = responses[Math.min(requests.length, responses.length) - 1]
      return respond()
    }),
  )
  return requests
}

const ok = () => HttpResponse.json({ redirect: false, token: null, user: null })
const authError =
  (code: string, status = 400) =>
  () =>
    HttpResponse.json({ code, message: code }, { status })

const socialProviders = ['Google', 'Microsoft', 'Apple']

async function fillCredentials(
  user: ReturnType<typeof userEvent.setup>,
  password: string,
) {
  await user.type(screen.getByLabelText('E-Mail-Adresse'), 'alex@example.com')
  await user.type(screen.getByLabelText('Passwort'), password)
}

describe('AuthPage closing actions', () => {
  it('stacks the sign-in action at full width on all display sizes', () => {
    renderAuthPage()
    expect(
      screen.getByRole('button', { name: 'Anmelden' }).parentElement,
    ).toHaveStyle({ alignItems: 'stretch', flexDirection: 'column-reverse' })
  })

  it('shows the primary sign-in action above resending the verification link', async () => {
    answerAuth('sign-in/email', authError('EMAIL_NOT_VERIFIED', 403))
    const user = renderAuthPage()
    await user.type(
      screen.getByLabelText(/E-Mail-Adresse/),
      'tester@example.test',
    )
    await user.type(
      screen.getByLabelText(/^Passwort/, { selector: 'input' }),
      'Test-Passwort-123!',
    )
    await user.click(screen.getByRole('button', { name: 'Anmelden' }))

    await screen.findByRole('heading', { name: 'E-Mail bestätigen' })
    const resend = screen.getByRole('button', {
      name: 'Bestätigungslink erneut senden',
    })
    const signIn = screen.getByRole('button', { name: 'Zur Anmeldung' })
    expect(resend.parentElement).toBe(signIn.parentElement)
    // Reversed column: the later primary action is shown on top.
    expect(
      resend.compareDocumentPosition(signIn) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(signIn.parentElement).toHaveStyle({
      alignItems: 'stretch',
      flexDirection: 'column-reverse',
    })
  })
})

describe('AuthPage sign-in', () => {
  it('submits email sign-in credentials', async () => {
    const requests = answerAuth('sign-in/email', ok)
    const user = renderAuthPage()

    await fillCredentials(user, 'password123')
    await user.click(screen.getByRole('button', { name: 'Anmelden' }))

    await vi.waitFor(() =>
      expect(requests).toEqual([
        {
          callbackURL: '/',
          email: 'alex@example.com',
          password: 'password123',
        },
      ]),
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows authentication failures to the user', async () => {
    answerAuth('sign-in/email', authError('INVALID_EMAIL_OR_PASSWORD', 401))
    const user = renderAuthPage()

    await fillCredentials(user, 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Anmelden' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'E-Mail-Adresse oder Passwort ist falsch.',
    )
  })

  it('does not offer social sign-in during sign-in or registration', async () => {
    const user = renderAuthPage()

    for (const provider of socialProviders)
      expect(
        screen.queryByRole('button', { name: `Mit ${provider} fortfahren` }),
      ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Registrieren' }))
    expect(
      screen.getByRole('heading', { name: 'Konto erstellen' }),
    ).toBeVisible()
    for (const provider of socialProviders)
      expect(
        screen.queryByRole('button', { name: `Mit ${provider} fortfahren` }),
      ).not.toBeInTheDocument()
  })

  it('toggles password visibility in both modes and keeps the mode switch as an inline action', async () => {
    const user = renderAuthPage()
    const password = screen.getByLabelText('Passwort')
    expect(password).toHaveAttribute('type', 'password')
    password.focus()
    await user.tab()
    expect(
      screen.getByRole('button', { name: 'Passwort anzeigen' }),
    ).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(password).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Passwort verbergen' }))
    expect(password).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: 'Registrieren' }))
    expect(
      screen.getByText('Schon registriert?', { exact: false }),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Passwort anzeigen' }))
    expect(screen.getByLabelText('Passwort')).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Anmelden' }))
    expect(screen.getByLabelText('Passwort')).toHaveAttribute(
      'type',
      'password',
    )
  })
})

describe('AuthPage registration', () => {
  it('shows the email verification state after registration', async () => {
    const requests = answerAuth('sign-up/email', ok)
    const user = renderAuthPage()

    await user.click(screen.getByRole('button', { name: 'Registrieren' }))
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
    await fillCredentials(user, 'Password123')
    await user.click(screen.getByRole('button', { name: 'Registrieren' }))

    const message = await screen.findByRole('status')
    expect(message).toHaveTextContent(
      'Du erhältst eine E-Mail mit einem Bestätigungslink. Öffne den Link, um dein Konto vor der Anmeldung freizuschalten. Prüfe dein Postfach und ggf. den Spam-Ordner. Falls du keine Mail erhalten hast, kannst du einen neuen Bestätigungslink anfordern.',
    )
    const illustration = screen
      .getByRole('main')
      .querySelector('svg[viewBox="0 0 891.191 800"]')
    expect(illustration).toHaveAttribute('aria-hidden', 'true')
    const heading = screen.getByRole('heading', { name: 'E-Mail bestätigen' })
    expect(illustration?.compareDocumentPosition(heading)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
    expect(screen.getByRole('main')).toContainElement(heading)
    expect(
      await screen.findByRole('button', { name: 'Darstellung' }),
    ).toBeVisible()
    expect(requests).toEqual([
      {
        email: 'alex@example.com',
        name: 'alex@example.com',
        password: 'Password123',
      },
    ])
  })

  it('validates password requirements as the user types and prevents invalid registration', async () => {
    const requests = answerAuth('sign-up/email', ok)
    const user = renderAuthPage()

    await user.click(screen.getByRole('button', { name: 'Registrieren' }))
    const password = screen.getByLabelText('Passwort')
    expect(password).toHaveAttribute(
      'aria-describedby',
      'password-requirements',
    )
    expect(screen.getByText('Mindestens 8 Zeichen')).toHaveTextContent(
      'Noch offen',
    )
    expect(screen.getByText('Mindestens ein Großbuchstabe')).toHaveTextContent(
      'Noch offen',
    )
    expect(screen.queryByText('Passwortanforderungen:')).not.toBeInTheDocument()
    expect(screen.queryByText(/Höchstens 128 Zeichen/)).not.toBeInTheDocument()

    await fillCredentials(user, 'password')
    expect(screen.getByText('Mindestens 8 Zeichen')).toHaveTextContent(
      'Erfüllt',
    )
    expect(screen.getByText('Mindestens ein Kleinbuchstabe')).toHaveTextContent(
      'Erfüllt',
    )
    expect(screen.getByText('Mindestens eine Zahl')).toHaveTextContent(
      'Noch offen',
    )
    await user.click(screen.getByRole('button', { name: 'Registrieren' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Passwort erfüllt nicht alle Anforderungen.',
    )
    expect(requests).toHaveLength(0)

    await user.type(password, 'A1')
    expect(screen.getByText('Mindestens ein Großbuchstabe')).toHaveTextContent(
      'Erfüllt',
    )
    expect(screen.getByText('Mindestens eine Zahl')).toHaveTextContent(
      'Erfüllt',
    )
    await user.clear(password)
    expect(screen.getByText('Mindestens 8 Zeichen')).toHaveTextContent(
      'Noch offen',
    )
  })

  it('explains the length limit only when an overlong password is submitted', async () => {
    const requests = answerAuth('sign-up/email', ok)
    const user = renderAuthPage()

    await user.click(screen.getByRole('button', { name: 'Registrieren' }))
    await user.type(screen.getByLabelText('E-Mail-Adresse'), 'alex@example.com')
    await user.click(screen.getByLabelText('Passwort'))
    await user.paste(`A1${'a'.repeat(127)}`)
    await user.click(screen.getByRole('button', { name: 'Registrieren' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Passwort darf höchstens 128 Zeichen lang sein.',
    )
    expect(requests).toHaveLength(0)
  })

  it('translates a server-side password policy error', async () => {
    answerAuth('sign-up/email', authError('PASSWORD_REQUIREMENTS_NOT_MET'))
    const user = renderAuthPage()

    await user.click(screen.getByRole('button', { name: 'Registrieren' }))
    await fillCredentials(user, 'Password123')
    await user.click(screen.getByRole('button', { name: 'Registrieren' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Das Passwort erfüllt nicht alle Anforderungen.',
    )
    expect(
      screen.queryByRole('heading', { name: 'E-Mail bestätigen' }),
    ).not.toBeInTheDocument()
  })
})

describe('AuthPage email verification', () => {
  it('lets an unverified user resend the verification email and shows delivery errors', async () => {
    answerAuth('sign-in/email', authError('EMAIL_NOT_VERIFIED', 403))
    const requests = answerAuth(
      'send-verification-email',
      () =>
        HttpResponse.json(
          { message: 'Internal Server Error' },
          { status: 500 },
        ),
      () => HttpResponse.json({ status: true }),
    )
    const user = renderAuthPage()

    await fillCredentials(user, 'password123')
    await user.click(screen.getByRole('button', { name: 'Anmelden' }))
    await user.click(
      await screen.findByRole('button', {
        name: 'Bestätigungslink erneut senden',
      }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Der Bestätigungslink konnte nicht gesendet werden.',
    )
    expect(queryToasts()).toEqual([])
    expect(requests).toEqual([{ callbackURL: '/', email: 'alex@example.com' }])

    await user.click(
      screen.getByRole('button', { name: 'Bestätigungslink erneut senden' }),
    )
    const toast = await findToast(/wurde ein Bestätigungslink gesendet/)
    expect(toast).toBeVisible()
    expect(queryToasts()).toEqual([
      toast.closest('[data-scope="toast"][data-part="root"]'),
    ])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    // The verification instructions stay on the page.
    expect(
      screen.getByRole('heading', { name: 'E-Mail bestätigen' }),
    ).toBeVisible()
  })
})

describe('AuthPage password recovery', () => {
  it('requests a password reset with neutral feedback and handles request failures', async () => {
    const requests = answerAuth(
      'request-password-reset',
      authError('SERVER_ERROR', 500),
      () => HttpResponse.json({ status: true }),
    )
    const user = renderAuthPage()

    await user.click(
      screen.getByRole('button', { name: 'Passwort vergessen?' }),
    )
    await user.type(screen.getByLabelText('E-Mail-Adresse'), 'alex@example.com')
    await user.click(screen.getByRole('button', { name: 'Link anfordern' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Die Anfrage konnte nicht verarbeitet werden.',
    )
    await user.click(screen.getByRole('button', { name: 'Link anfordern' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Falls ein Konto für diese E-Mail-Adresse besteht',
    )
    expect(requests).toHaveLength(2)
    expect(requests.at(-1)).toEqual({
      email: 'alex@example.com',
      redirectTo: '/reset-password',
    })
    await user.click(screen.getByRole('button', { name: 'Zur Anmeldung' }))
    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeVisible()
  })
})
