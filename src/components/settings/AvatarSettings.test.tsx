// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
    render(
      <ChakraProvider value={defaultSystem}>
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
        />
      </ChakraProvider>,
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
    render(
      <ChakraProvider value={defaultSystem}>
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
        />
      </ChakraProvider>,
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Avatar entfernen' }),
    )
    expect(remove).toHaveBeenCalledOnce()
    expect(await screen.findByRole('status')).toHaveTextContent('entfernt')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('reports removal errors without pretending the avatar was removed', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <ChakraProvider value={defaultSystem}>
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
        />
      </ChakraProvider>,
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Avatar entfernen' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('nicht entfernt')
    expect(screen.getByText('blob:avatar')).toBeVisible()
    expect(log).toHaveBeenCalledOnce()
  })

  it('disables avatar actions while removal is in progress', async () => {
    let finishRemove: () => void = () => {}
    const remove = vi.fn(
      () => new Promise<void>((resolve) => (finishRemove = resolve)),
    )
    render(
      <ChakraProvider value={defaultSystem}>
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
        />
      </ChakraProvider>,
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
    expect(await screen.findByRole('status')).toHaveTextContent('entfernt')
  })

  it('does not show removal inside the editor', async () => {
    render(
      <ChakraProvider value={defaultSystem}>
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
        />
      </ChakraProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeVisible()
    expect(
      within(dialog).queryByRole('button', { name: 'Avatar entfernen' }),
    ).not.toBeInTheDocument()
  })
})
