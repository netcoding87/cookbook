// @vitest-environment jsdom
import { Button, ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { baseStyle, mdStyle } from '@/test/styles'
import { FormActions } from './FormActions'
import type { ComponentProps } from 'react'

afterEach(cleanup)

function renderActions(props: Partial<ComponentProps<typeof FormActions>>) {
  return render(
    <ChakraProvider value={defaultSystem}>
      <FormActions data-testid="actions" {...props}>
        <Button>Abbrechen</Button>
        <Button>Speichern</Button>
      </FormActions>
    </ChakraProvider>,
  )
}

function buttonNames() {
  return screen.getAllByRole('button').map((button) => button.textContent)
}

describe('FormActions', () => {
  it('keeps the given order with the primary action last', () => {
    renderActions({})
    expect(buttonNames()).toEqual(['Abbrechen', 'Speichern'])
  })

  it('stacks reversed at full width below md and forms a right-aligned row from md', () => {
    renderActions({})
    const actions = screen.getByTestId('actions')
    expect(baseStyle(actions)).toMatchObject({
      'align-items': 'stretch',
      'flex-direction': 'column-reverse',
      'justify-content': 'flex-end',
      width: 'var(--chakra-sizes-full)',
    })
    expect(mdStyle(actions)).toMatchObject({
      'align-items': 'center',
      'flex-direction': 'row',
    })
  })

  it('renders the auxiliary action first, above the actions below md and at the row start from md', () => {
    renderActions({ auxiliary: <Button>Anderes Bild auswählen</Button> })
    expect(buttonNames()).toEqual([
      'Anderes Bild auswählen',
      'Abbrechen',
      'Speichern',
    ])
    const outer = screen.getByTestId('actions')
    expect(baseStyle(outer)).toMatchObject({ 'flex-direction': 'column' })
    expect(mdStyle(outer)).toMatchObject({ 'flex-direction': 'row' })
    const closing = screen.getByText('Abbrechen').parentElement!
    expect(baseStyle(closing)).toMatchObject({ 'justify-content': 'flex-end' })
    expect(mdStyle(closing)).toMatchObject({ 'flex-direction': 'row' })
  })

  it('uses the narrow layout on all sizes when stacked', () => {
    renderActions({ stacked: true })
    const actions = screen.getByTestId('actions')
    expect(baseStyle(actions)).toMatchObject({
      'align-items': 'stretch',
      'flex-direction': 'column-reverse',
    })
    expect(mdStyle(actions)).toEqual({})
  })
})
