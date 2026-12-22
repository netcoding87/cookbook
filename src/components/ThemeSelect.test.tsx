// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { Provider } from '@/components/ui/provider'
import { ThemeSelect } from './ThemeSelect'

let systemIsDark = false
const themeListeners = new Set<(event: MediaQueryListEvent) => void>()

beforeEach(() => {
  systemIsDark = false
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query === '(prefers-color-scheme: dark)' && systemIsDark,
      media: query,
      addListener: (listener: (event: MediaQueryListEvent) => void) => {
        if (query === '(prefers-color-scheme: dark)')
          themeListeners.add(listener)
      },
      removeListener: (listener: (event: MediaQueryListEvent) => void) => {
        themeListeners.delete(listener)
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.classList.remove('light', 'dark')
  themeListeners.clear()
})

afterAll(() => {
  vi.unstubAllGlobals()
})

function renderThemeSelect() {
  render(
    <Provider>
      <ThemeSelect />
    </Provider>,
  )
  return userEvent.setup()
}

async function expectSelectedTheme(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  await user.click(await screen.findByRole('button', { name: 'Darstellung' }))
  const selected = await screen.findByRole('menuitemradio', {
    name,
    checked: true,
  })
  expect(selected).toBeVisible()
  expect(selected.querySelectorAll('svg')).toHaveLength(1)
  await user.keyboard('{Escape}')
}

describe('ThemeSelect', () => {
  it('allows the appearance menu to be operated with the keyboard', async () => {
    const user = renderThemeSelect()

    const trigger = await screen.findByRole('button', { name: 'Darstellung' })
    await user.tab()
    expect(trigger).toHaveFocus()
    await user.keyboard('{Enter}')
    const menu = await screen.findByRole('menu')
    expect(menu).toBeVisible()
    await waitFor(() => expect(menu).toHaveFocus())
    await user.keyboard('{ArrowDown}')
    const darkOption = await screen.findByRole('menuitemradio', {
      name: 'Dunkel',
    })
    await waitFor(() =>
      expect(menu).toHaveAttribute('aria-activedescendant', darkOption.id),
    )
    await user.keyboard('{Enter}')
    await waitFor(() => expect(localStorage.getItem('theme')).toBe('dark'))
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('defaults to system and follows changes to the system appearance', async () => {
    const user = renderThemeSelect()

    await expectSelectedTheme(user, 'System')
    await waitFor(() => expect(document.documentElement).toHaveClass('light'))

    systemIsDark = true
    act(() => {
      for (const listener of themeListeners) {
        listener({ matches: true } as MediaQueryListEvent)
      }
    })
    await waitFor(() => expect(document.documentElement).toHaveClass('dark'))
    await expectSelectedTheme(user, 'System')
  })
})
