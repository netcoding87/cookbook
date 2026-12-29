// @vitest-environment jsdom
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { HttpResponse, http } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/msw/server'
import { createTestRecipeScope } from '@/test/recipes'
import { findToast, renderPage } from '@/test/render'
import { RecipeSharingControls } from './RecipeSharingControls'
import type { Recipe } from '@/lib/recipe'

const recipe: Recipe = {
  id: 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82',
  name: 'Suppe',
  revision: 1,
}
const shareLink = () => `${window.location.origin}/share/share-token`

type ShareState =
  { enabled: false; token: null } | { enabled: true; token: string }

/**
 * Answers the sharing API for one recipe and records every change request.
 * A failing change keeps the stored state.
 */
function serveSharing({
  enabled = false,
  failChanges = false,
}: { enabled?: boolean; failChanges?: boolean } = {}) {
  const enabledState: ShareState = { enabled: true, token: 'share-token' }
  const disabledState: ShareState = { enabled: false, token: null }
  let state = enabled ? enabledState : disabledState
  const changes: Array<{ id: string; enabled: boolean }> = []
  server.use(
    http.get('*/api/recipe-share', () => HttpResponse.json(state)),
    http.put('*/api/recipe-share', async ({ request }) => {
      const change = (await request.json()) as { id: string; enabled: boolean }
      changes.push(change)
      if (failChanges)
        return HttpResponse.json({ error: 'offline' }, { status: 503 })
      state = change.enabled ? enabledState : disabledState
      return HttpResponse.json(state)
    }),
  )
  return changes
}

async function renderSharingControls() {
  const { scope } = createTestRecipeScope({ recipes: [recipe] })
  await scope.collection.preload()
  return renderPage(
    <RecipeSharingControls recipeId={recipe.id} scope={scope} />,
  )
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('RecipeSharingControls', () => {
  it('enables sharing and copies the link', async () => {
    const changes = serveSharing()
    const { user } = await renderSharingControls()
    expect(
      screen.getByText(
        'Jeder mit dem Link kann das Rezept sehen und weitergeben.',
      ),
    ).toBeVisible()
    expect(
      screen.queryByText(/Einschalten entsteht ein neuer Link/),
    ).not.toBeInTheDocument()
    const toggle = screen.getByRole('checkbox', {
      name: 'Rezept über Link teilen',
    })
    await waitFor(() => expect(toggle).toBeEnabled())

    await user.click(toggle)

    const link = await screen.findByRole('textbox', { name: 'Rezeptlink' })
    expect(link).toHaveValue(shareLink())
    expect(toggle).toBeChecked()
    expect(changes).toEqual([{ enabled: true, id: recipe.id }])
    const copyButton = screen.getByRole('button', { name: 'Link kopieren' })
    expect(link.parentElement).toContainElement(copyButton)

    await user.click(copyButton)

    const toast = await findToast('Link kopiert.')
    expect(toast).toBeVisible()
    expect(
      toast.closest('[data-scope="toast"][data-part="root"]'),
    ).not.toBeNull()
    await expect(navigator.clipboard.readText()).resolves.toBe(shareLink())
  })

  it('reports a sharing failure without changing the displayed state', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const changes = serveSharing({ failChanges: true })
    const { user } = await renderSharingControls()
    const toggle = screen.getByRole('checkbox', {
      name: 'Rezept über Link teilen',
    })
    await waitFor(() => expect(toggle).toBeEnabled())

    await user.click(toggle)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Rezeptfreigabe konnte nicht gespeichert werden.',
    )
    await waitFor(() => expect(toggle).not.toBeChecked())
    expect(changes).toEqual([{ enabled: true, id: recipe.id }])
    expect(
      screen.queryByRole('textbox', { name: 'Rezeptlink' }),
    ).not.toBeInTheDocument()
  })

  it('disables sharing and reports copy failures', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const changes = serveSharing({ enabled: true })
    const { user } = await renderSharingControls()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(
      new Error('denied'),
    )

    await user.click(
      await screen.findByRole('button', { name: 'Link kopieren' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Rezeptlink konnte nicht kopiert werden.',
    )
    expect(screen.queryByText('Link kopiert.')).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('checkbox', { name: 'Rezept über Link teilen' }),
    )

    await waitFor(() =>
      expect(
        screen.queryByRole('textbox', { name: 'Rezeptlink' }),
      ).not.toBeInTheDocument(),
    )
    expect(
      screen.getByRole('checkbox', { name: 'Rezept über Link teilen' }),
    ).not.toBeChecked()
    expect(changes).toEqual([{ enabled: false, id: recipe.id }])
  })

  it('does not show a stale copy success after a later copy fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    serveSharing({ enabled: true })
    const { user } = await renderSharingControls()
    let finishCopy = () => {}
    const pendingCopy = new Promise<void>((resolve) => {
      finishCopy = resolve
    })
    vi.spyOn(navigator.clipboard, 'writeText')
      .mockReturnValueOnce(pendingCopy)
      .mockRejectedValueOnce(new Error('denied'))
    const copyButton = await screen.findByRole('button', {
      name: 'Link kopieren',
    })

    await user.click(copyButton)
    await user.click(copyButton)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Rezeptlink konnte nicht kopiert werden.',
    )
    await act(() => {
      finishCopy()
      return pendingCopy
    })
    expect(screen.queryByText('Link kopiert.')).not.toBeInTheDocument()
  })
})
