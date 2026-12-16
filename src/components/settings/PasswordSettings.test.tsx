// @vitest-environment jsdom
import { useState } from 'react'
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PasswordSettings } from './PasswordSettings'

const mocks = vi.hoisted(() => ({ changePassword: vi.fn() }))
vi.mock('@/lib/auth-client', () => ({
  authClient: { changePassword: mocks.changePassword },
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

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
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ hasPassword: false }))
    vi.stubGlobal('fetch', fetchMock)
    renderSettings()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    expect(
      screen.queryByRole('heading', { name: 'Passwort ändern' }),
    ).not.toBeInTheDocument()
    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      'X-Cookbook-Session': 'session-one',
    })
  })

  it('changes an existing password without revoking other sessions', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ hasPassword: true })),
    )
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
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ hasPassword: true })),
    )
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
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ hasPassword: true })),
    )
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
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ hasPassword: true })),
    )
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
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ hasPassword: true })),
    )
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
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ hasPassword: true })),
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
      'Other-Password123',
    )
    await user.click(screen.getByRole('button', { name: 'Passwort ändern' }))
    expect(screen.getByRole('alert')).toHaveTextContent('stimmen nicht überein')
    expect(mocks.changePassword).not.toHaveBeenCalled()
  })

  it('reports an incorrect current password', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ hasPassword: true })),
    )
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
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ hasPassword: true })),
    )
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
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(Response.json({ hasPassword: true }))
    vi.stubGlobal('fetch', fetchMock)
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
