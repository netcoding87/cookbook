// @vitest-environment jsdom
import { Button, ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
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

/** Declarations that apply to the element from the `md` breakpoint on. */
function mdStyle(element: Element) {
  const style: Record<string, string> = {}
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (!(rule instanceof CSSMediaRule)) continue
      if (!rule.conditionText.includes('min-width: 48rem')) continue
      for (const inner of rule.cssRules) {
        if (!(inner instanceof CSSStyleRule)) continue
        if (!element.matches(inner.selectorText)) continue
        for (let index = 0; index < inner.style.length; index++) {
          const property = inner.style.item(index)
          style[property] = inner.style.getPropertyValue(property)
        }
      }
    }
  }
  return style
}

describe('FormActions', () => {
  it('keeps the given order with the primary action last', () => {
    renderActions({})
    expect(buttonNames()).toEqual(['Abbrechen', 'Speichern'])
  })

  it('stacks reversed at full width below md and forms a right-aligned row from md', () => {
    renderActions({})
    const actions = screen.getByTestId('actions')
    expect(actions).toHaveStyle({
      alignItems: 'stretch',
      flexDirection: 'column-reverse',
      justifyContent: 'flex-end',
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
    expect(outer).toHaveStyle({ flexDirection: 'column' })
    expect(mdStyle(outer)).toMatchObject({ 'flex-direction': 'row' })
    const closing = screen.getByText('Abbrechen').parentElement!
    expect(closing).toHaveStyle({ justifyContent: 'flex-end' })
    expect(mdStyle(closing)).toMatchObject({ 'flex-direction': 'row' })
  })

  it('uses the narrow layout on all sizes when stacked', () => {
    renderActions({ stacked: true })
    const actions = screen.getByTestId('actions')
    expect(actions).toHaveStyle({
      alignItems: 'stretch',
      flexDirection: 'column-reverse',
    })
    expect(mdStyle(actions)).toEqual({})
  })
})
