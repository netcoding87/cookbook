// @vitest-environment jsdom
import { useState } from 'react'
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PasswordSettings } from './PasswordSettings'
import { server } from '@/test/msw/server'

const mocks = vi.hoisted(() => ({ changePassword: vi.fn() }))
vi.mock('@/lib/auth-client', () => ({
  authClient: { changePassword: mocks.changePassword },
}))

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

function servePasswordStatus(hasPassword: boolean) {
  const requests: Array<Request> = []
  server.use(
    http.get('*/api/account/password', ({ request }) => {
      requests.push(request)
      return HttpResponse.json({ hasPassword })
    }),
  )
  return requests
}

function renderSettings() {
  function Settings() {
    const [passwordChanged, onPasswordChange] = useState(false)
    return (
      <PasswordSettings
        onPasswordChange={onPasswordChange}
        passwordChanged={passwordChanged}
        sessionId="session-one"
      />
    )
  }
  render(
    <ChakraProvider value={defaultSystem}>
      <Settings />
    </ChakraProvider>,
  )
}

describe('PasswordSettings', () => {
  it('hides the password section for accounts without a password', async () => {
    const requests = servePasswordStatus(false)
    renderSettings()
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(
      screen.queryByRole('heading', { name: 'Passwort ändern' }),
    ).not.toBeInTheDocument()
    expect(requests[0].headers.get('X-Cookbook-Session')).toBe('session-one')
  })

  it('changes an existing password without revoking other sessions', async () => {
    servePasswordStatus(true)
    mocks.changePassword.mockResolvedValue({ data: { user: {} }, error: null })
    renderSettings()
    const user = userEvent.setup()
    await user.type(
      await screen.findByLabelText('Aktuelles Passwort'),
      'Old-Password123',
    )
    await user.type(screen.getByLabelText('Neues Passwort'), 'New-Password123')
    await user.type(
      screen.getByLabelText('Neues Passwort wiederholen'),
      'New-Password123',
    )
    await user.click(screen.getByRole('button', { name: 'Passwort ändern' }))
    expect(mocks.changePassword).toHaveBeenCalledWith({
      currentPassword: 'Old-Password123',
      newPassword: 'New-Password123',
      revokeOtherSessions: false,
      fetchOptions: { headers: { 'X-Cookbook-Session': 'session-one' } },
    })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Passwort wurde geändert',
    )
    expect(screen.getByLabelText('Neues Passwort')).toHaveValue('')
    expect(screen.getByLabelText('Neues Passwort wiederholen')).toHaveValue('')
  })

  it('shows the loading state while the password is changed', async () => {
    servePasswordStatus(true)
    let finish: (value: unknown) => void = () => {}
    mocks.changePassword.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    renderSettings()
    const user = userEvent.setup()
    await user.type(
      await screen.findByLabelText('Aktuelles Passwort'),
      'Old-Password123',
    )
    await user.type(screen.getByLabelText('Neues Passwort'), 'New-Password123')
    await user.type(
      screen.getByLabelText('Neues Passwort wiederholen'),
      'New-Password123',
    )
    await user.click(screen.getByRole('button', { name: 'Passwort ändern' }))
    const changing = screen.getByRole('button', {
      name: 'Passwort wird geändert …',
    })
    expect(changing).toHaveAttribute('data-loading')
    expect(changing).toBeDisabled()
    finish({ data: { user: {} }, error: null })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Passwort wurde geändert',
    )
  })

  it('updates the password requirements while typing', async () => {
    servePasswordStatus(true)
    renderSettings()
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Neues Passwort'), 'A1')
    expect(screen.getByText('Mindestens ein Großbuchstabe')).toHaveTextContent(
      'Erfüllt:',
    )
    expect(screen.getByText('Mindestens eine Zahl')).toHaveTextContent(
      'Erfüllt:',
    )
    expect(screen.getByText('Mindestens 8 Zeichen')).toHaveTextContent(
      'Noch offen:',
    )
    expect(screen.getByText('Mindestens ein Kleinbuchstabe')).toHaveTextContent(
      'Noch offen:',
    )
  })

  it('updates the matching requirement for both password fields', async () => {
    servePasswordStatus(true)
    renderSettings()
    const user = userEvent.setup()
    const password = await screen.findByLabelText('Neues Passwort')
    const confirmation = screen.getByLabelText('Neues Passwort wiederholen')
    const matching = screen.getByText('Passwörter stimmen überein')
    expect(matching).toHaveTextContent('Noch offen:')
    expect(confirmation).toHaveAccessibleDescription(
      /Passwörter stimmen überein/,
    )
    await user.type(password, 'New-Password123')
    await user.type(confirmation, 'Different123')
    expect(matching).toHaveTextContent('Noch offen:')
    await user.clear(confirmation)
    await user.type(confirmation, 'New-Password123')
    expect(matching).toHaveTextContent('Erfüllt:')
    await user.type(password, '4')
    expect(matching).toHaveTextContent('Noch offen:')
    await user.clear(password)
    await user.clear(confirmation)
    expect(matching).toHaveTextContent('Noch offen:')
  })

  it('rejects invalid new passwords without making a request', async () => {
    servePasswordStatus(true)
    renderSettings()
    const user = userEvent.setup()
    await user.type(
      await screen.findByLabelText('Aktuelles Passwort'),
      'Old-Password123',
    )
    await user.type(screen.getByLabelText('Neues Passwort'), 'weak')
    await user.type(screen.getByLabelText('Neues Passwort wiederholen'), 'weak')
    await user.click(screen.getByRole('button', { name: 'Passwort ändern' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Anforderungen')
    expect(mocks.changePassword).not.toHaveBeenCalled()
  })

  it('prevents submission if the new passwords do not match', async () => {
    servePasswordStatus(true)
    renderSettings()
    const user = userEvent.setup()
    await user.type(
      await screen.findByLabelText('Aktuelles Passwort'),
      'Old-Password123',
    )
    await user.type(screen.getByLabelText('Neues Passwort'), 'New-Password123')
    await user.type(
      screen.getByLabelText('Neues Passwort wiederholen'),
      'Other-Password123',
    )
    await user.click(screen.getByRole('button', { name: 'Passwort ändern' }))
    expect(screen.getByRole('alert')).toHaveTextContent('stimmen nicht überein')
    expect(mocks.changePassword).not.toHaveBeenCalled()
  })

  it('reports an incorrect current password', async () => {
    servePasswordStatus(true)
    mocks.changePassword.mockResolvedValue({
      data: null,
      error: { code: 'INVALID_PASSWORD' },
    })
    renderSettings()
    const user = userEvent.setup()
    await user.type(
      await screen.findByLabelText('Aktuelles Passwort'),
      'Wrong-Password123',
    )
    await user.type(screen.getByLabelText('Neues Passwort'), 'New-Password123')
    await user.type(
      screen.getByLabelText('Neues Passwort wiederholen'),
      'New-Password123',
    )
    await user.click(screen.getByRole('button', { name: 'Passwort ändern' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Passwort ist falsch',
    )
  })

  it('reports an unavailable authentication service', async () => {
    servePasswordStatus(true)
    mocks.changePassword.mockRejectedValue(new Error('offline'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    renderSettings()
    const user = userEvent.setup()
    await user.type(
      await screen.findByLabelText('Aktuelles Passwort'),
      'Old-Password123',
    )
    await user.type(screen.getByLabelText('Neues Passwort'), 'New-Password123')
    await user.type(
      screen.getByLabelText('Neues Passwort wiederholen'),
      'New-Password123',
    )
    await user.click(screen.getByRole('button', { name: 'Passwort ändern' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'nicht erreichbar',
    )
    expect(log).toHaveBeenCalledOnce()
  })

  it('reports unavailable password status and retries the request in place', async () => {
    servePasswordStatus(true)
    server.use(
      http.get('*/api/account/password', () => HttpResponse.error(), {
        once: true,
      }),
    )
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    renderSettings()
    expect(await screen.findByRole('alert')).toHaveTextContent('nicht geladen')
    expect(log).toHaveBeenCalledOnce()

    await userEvent.click(
      screen.getByRole('button', { name: 'Erneut versuchen' }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Passwort ändern' }),
    ).toBeVisible()
  })
})
