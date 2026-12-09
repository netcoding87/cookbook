// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ShellErrorBoundary } from './ShellErrorBoundary'
import { trackRecipeDraft } from './recipes/RecipeDraftContext'
import type { RecipeDraft } from './recipes/RecipeDraftContext'

function Failing(): never {
  throw new Error('Provider failure')
}

let untrack: (() => void) | null = null

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  untrack?.()
  untrack = null
  cleanup()
  vi.restoreAllMocks()
})

function dirtyDraft(): RecipeDraft {
  const initial = { id: 'recipe-1', name: 'Suppe' }
  return {
    recipe: initial,
    initial,
    draft: { ...initial, name: 'Suppe neu' },
    image: { action: 'keep' },
    tag: '',
    error: '',
    conflict: false,
    pending: false,
  }
}

it('renders its children while nothing fails', () => {
  render(
    <ShellErrorBoundary>
      <div>Anwendung</div>
    </ShellErrorBoundary>,
  )

  expect(screen.getByText('Anwendung')).toBeVisible()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

it('shows a usable fallback without Chakra when the shell fails', async () => {
  const user = userEvent.setup()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(
    <ShellErrorBoundary>
      <Failing />
    </ShellErrorBoundary>,
  )

  expect(screen.getByRole('alert')).toHaveTextContent(
    'Die Anwendung konnte nicht dargestellt werden.',
  )
  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'Da ist etwas schiefgelaufen.',
    }),
  ).toBeVisible()
  expect(document.querySelector('[class*="chakra"]')).toBeNull()

  const button = screen.getByRole('button', { name: 'Seite neu laden' })
  await user.tab()
  expect(button).toHaveFocus()
  expect(window.confirm).not.toHaveBeenCalled()
})

it('warns before reloading over an unsaved recipe draft and respects cancellation', async () => {
  const user = userEvent.setup()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  untrack = trackRecipeDraft({ current: dirtyDraft() })
  render(
    <ShellErrorBoundary>
      <Failing />
    </ShellErrorBoundary>,
  )

  await user.click(screen.getByRole('button', { name: 'Seite neu laden' }))

  expect(confirm).toHaveBeenCalledWith('Ungespeicherte Änderungen verwerfen?')
  expect(screen.getByRole('alert')).toBeVisible()
})
