// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { queryToasts, renderPage } from '@/test/render'
import { AvatarSettings } from './AvatarSettings'

vi.mock('./UserAvatar', () => ({
  UserAvatar: ({
    customUrl,
    email,
  }: {
    customUrl: string | null
    email: string
  }) => <div>{customUrl ?? email.charAt(0)}</div>,
}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('AvatarSettings', () => {
  it('only shows the upload field after opening the editor', async () => {
    await renderPage(
      <AvatarSettings
        avatar={{
          sessionId: 'session',
          url: null,
          loading: false,
          save: vi.fn(),
          remove: vi.fn(),
        }}
        email="cook@example.com"
        providerUrl={null}
      />,
    )
    expect(screen.getByText('c')).toBeVisible()
    expect(
      screen.queryByLabelText('Avatarbild auswählen'),
    ).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    expect(
      screen.getByRole('dialog', { name: 'Avatar bearbeiten' }),
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Avatarbild auswählen' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Avatar entfernen' }),
    ).not.toBeInTheDocument()
  })

  it('removes a custom avatar', async () => {
    const remove = vi.fn().mockResolvedValue(undefined)
    await renderPage(
      <AvatarSettings
        avatar={{
          sessionId: 'session',
          url: 'blob:avatar',
          loading: false,
          save: vi.fn(),
          remove,
        }}
        email="cook@example.com"
        providerUrl={null}
      />,
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Avatar entfernen' }),
    )
    expect(remove).toHaveBeenCalledOnce()
    expect(await screen.findByText('Dein Avatar wurde entfernt.')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('reports removal errors without pretending the avatar was removed', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await renderPage(
      <AvatarSettings
        avatar={{
          sessionId: 'session',
          url: 'blob:avatar',
          loading: false,
          save: vi.fn(),
          remove: vi.fn().mockRejectedValue(new Error('offline')),
        }}
        email="cook@example.com"
        providerUrl={null}
      />,
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Avatar entfernen' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('nicht entfernt')
    expect(queryToasts()).toEqual([])
    expect(screen.getByText('blob:avatar')).toBeVisible()
    expect(log).toHaveBeenCalledOnce()
  })

  it('disables avatar actions while removal is in progress', async () => {
    let finishRemove: () => void = () => {}
    const remove = vi.fn(
      () => new Promise<void>((resolve) => (finishRemove = resolve)),
    )
    await renderPage(
      <AvatarSettings
        avatar={{
          sessionId: 'session',
          url: 'blob:avatar',
          loading: false,
          save: vi.fn(),
          remove,
        }}
        email="cook@example.com"
        providerUrl={null}
      />,
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Avatar entfernen' }),
    )
    expect(screen.getByRole('button', { name: 'Bearbeiten' })).toBeDisabled()
    const removing = screen.getByRole('button', {
      name: 'Avatar wird entfernt …',
    })
    expect(removing).toBeDisabled()
    expect(removing).toHaveAttribute('data-loading')
    finishRemove()
    expect(await screen.findByText('Dein Avatar wurde entfernt.')).toBeVisible()
  })

  it('does not show removal inside the editor', async () => {
    await renderPage(
      <AvatarSettings
        avatar={{
          sessionId: 'session',
          url: 'blob:avatar',
          loading: false,
          save: vi.fn(),
          remove: vi.fn(),
        }}
        email="cook@example.com"
        providerUrl={null}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeVisible()
    expect(
      within(dialog).queryByRole('button', { name: 'Avatar entfernen' }),
    ).not.toBeInTheDocument()
  })
})
