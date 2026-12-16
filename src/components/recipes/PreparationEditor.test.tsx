// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PreparationEditor } from './PreparationEditor'

// The rich text editor never finishes loading, so its fallback stays visible.
vi.mock('jodit-react', () => new Promise(() => {}))
vi.mock('@/components/ui/color-mode', () => ({
  useColorMode: () => ({ colorMode: 'light' }),
}))

afterEach(cleanup)

describe('PreparationEditor', () => {
  it('reserves the editor space with a labelled placeholder while it loads', () => {
    render(
      <ChakraProvider value={defaultSystem}>
        <PreparationEditor disabled={false} onChange={() => {}} value="" />
      </ChakraProvider>,
    )

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Zubereitungseditor wird geladen …')
    expect(status.querySelector('.chakra-skeleton')).not.toBeNull()
  })
})
