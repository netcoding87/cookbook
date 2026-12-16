// @vitest-environment jsdom
import { StrictMode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  RecipeScopeProvider,
  useRecipeScopeContext,
} from './RecipeScopeContext'

const mocks = vi.hoisted(() => ({
  createRecipeScope: vi.fn((sessionId: string) => ({
    sessionId,
    dispose: vi.fn().mockResolvedValue(undefined),
  })),
}))

vi.mock('@/db/collections', () => ({
  createRecipeScope: mocks.createRecipeScope,
}))

type MockScope = ReturnType<typeof mocks.createRecipeScope>

function ScopeConsumer({ label }: { label: string }) {
  const scope = useRecipeScopeContext() as MockScope | null
  return <output aria-label={label}>{scope?.sessionId ?? 'pending'}</output>
}

function lastScope() {
  return mocks.createRecipeScope.mock.results.at(-1)?.value as MockScope
}

afterEach(() => {
  cleanup()
  mocks.createRecipeScope.mockClear()
})

describe('RecipeScopeProvider', () => {
  it('shares one scope between all consumers of a session', async () => {
    const view = (
      <RecipeScopeProvider sessionId="session-a">
        <ScopeConsumer label="first" />
        <ScopeConsumer label="second" />
      </RecipeScopeProvider>
    )
    const app = render(view)

    expect(await screen.findByLabelText('first')).toHaveTextContent('session-a')
    expect(screen.getByLabelText('second')).toHaveTextContent('session-a')
    app.rerender(view)
    expect(mocks.createRecipeScope).toHaveBeenCalledOnce()
    expect(mocks.createRecipeScope).toHaveBeenCalledWith('session-a')
  })

  it('keeps the scope while consumers unmount and remount', async () => {
    const app = render(
      <RecipeScopeProvider sessionId="session-a">
        <ScopeConsumer label="overview" />
      </RecipeScopeProvider>,
    )
    await screen.findByText('session-a')
    const scope = lastScope()

    app.rerender(
      <RecipeScopeProvider sessionId="session-a">
        <ScopeConsumer label="recipe" />
      </RecipeScopeProvider>,
    )
    expect(screen.getByLabelText('recipe')).toHaveTextContent('session-a')
    app.rerender(
      <RecipeScopeProvider sessionId="session-a">
        <ScopeConsumer label="overview" />
      </RecipeScopeProvider>,
    )
    expect(screen.getByLabelText('overview')).toHaveTextContent('session-a')
    expect(mocks.createRecipeScope).toHaveBeenCalledOnce()
    expect(scope.dispose).not.toHaveBeenCalled()
  })

  it('disposes the scope when the provider unmounts', async () => {
    const app = render(
      <RecipeScopeProvider sessionId="session-a">
        <ScopeConsumer label="scope" />
      </RecipeScopeProvider>,
    )
    await screen.findByText('session-a')
    const scope = lastScope()

    app.unmount()
    expect(scope.dispose).toHaveBeenCalledOnce()
  })

  it('never exposes the previous session scope after the session changes', async () => {
    const seen: Array<string> = []
    function RecordingConsumer() {
      const scope = useRecipeScopeContext() as MockScope | null
      seen.push(scope?.sessionId ?? 'pending')
      return null
    }
    const app = render(
      <RecipeScopeProvider sessionId="session-a">
        <RecordingConsumer />
        <ScopeConsumer label="scope" />
      </RecipeScopeProvider>,
    )
    await screen.findByText('session-a')
    const previous = lastScope()
    seen.length = 0

    app.rerender(
      <RecipeScopeProvider sessionId="session-b">
        <RecordingConsumer />
        <ScopeConsumer label="scope" />
      </RecipeScopeProvider>,
    )
    await screen.findByText('session-b')
    expect(previous.dispose).toHaveBeenCalledOnce()
    expect(seen).not.toContain('session-a')
    expect(mocks.createRecipeScope).toHaveBeenLastCalledWith('session-b')
  })

  it('disposes the discarded scope of a StrictMode double mount', async () => {
    render(
      <StrictMode>
        <RecipeScopeProvider sessionId="session-a">
          <ScopeConsumer label="scope" />
        </RecipeScopeProvider>
      </StrictMode>,
    )
    await screen.findByText('session-a')

    const scopes = mocks.createRecipeScope.mock.results.map(
      ({ value }) => value as MockScope,
    )
    expect(
      scopes.filter((scope) => !scope.dispose.mock.calls.length),
    ).toHaveLength(1)
  })

  it('requires a provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<ScopeConsumer label="scope" />)).toThrow(
      'Recipe scope context is unavailable',
    )
  })
})
