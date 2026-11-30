// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { UserAvatar } from './UserAvatar'
import type { ImgHTMLAttributes, ReactNode } from 'react'

vi.mock('@chakra-ui/react', () => ({
  Avatar: {
    Root: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    Fallback: ({ name }: { name: string }) => <span>{name}</span>,
    Image: (props: ImgHTMLAttributes<HTMLImageElement>) => <img {...props} />,
  },
}))

describe('UserAvatar', () => {
  it('uses custom, then provider, then the initials fallback if images fail', () => {
    render(
      <UserAvatar
        customUrl="blob:custom"
        name="Cook Book"
        providerUrl="https://provider.example/avatar.png"
      />,
    )
    expect(screen.getByRole('presentation')).toHaveAttribute(
      'src',
      'blob:custom',
    )
    fireEvent.error(screen.getByRole('presentation'))
    expect(screen.getByRole('presentation')).toHaveAttribute(
      'src',
      'https://provider.example/avatar.png',
    )
    fireEvent.error(screen.getByRole('presentation'))
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument()
    expect(screen.getByText('Cook Book')).toBeVisible()
  })

  it('displays the provider again after the custom avatar is removed', () => {
    const { rerender } = render(
      <UserAvatar
        customUrl="blob:custom"
        name="Cook Book"
        providerUrl="https://provider.example/avatar.png"
      />,
    )
    rerender(
      <UserAvatar
        customUrl={null}
        name="Cook Book"
        providerUrl="https://provider.example/avatar.png"
      />,
    )
    expect(screen.getByRole('presentation')).toHaveAttribute(
      'src',
      'https://provider.example/avatar.png',
    )
  })
})
