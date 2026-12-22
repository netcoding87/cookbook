// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTestRecipeScope } from '@/test/recipes'
import { renderPage } from '@/test/render'
import { IngredientTable } from './IngredientTable'
import { RecipeForm } from './RecipeForm'
import type { RecipeIngredient } from '@/lib/recipe'

vi.mock('jodit-react', async () => {
  const React = await import('react')
  return {
    default: ({
      onChange,
      value,
    }: {
      onChange?: (value: string) => void
      value?: string
    }) =>
      React.createElement('div', {
        'aria-label': 'Zubereitung',
        'aria-multiline': 'true',
        className: 'jodit-wysiwyg',
        contentEditable: true,
        dangerouslySetInnerHTML: { __html: value ?? '' },
        onInput: (event: React.FormEvent<HTMLDivElement>) =>
          onChange?.(event.currentTarget.innerHTML),
        role: 'textbox',
      }),
  }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** Renders the table with its ingredients kept in state, like the form. */
async function renderTable(initial: Array<RecipeIngredient> = []) {
  const onChange = vi.fn<(ingredients: Array<RecipeIngredient>) => void>()
  function Ingredients() {
    const [ingredients, setIngredients] = useState(initial)
    return (
      <IngredientTable
        disabled={false}
        ingredients={ingredients}
        onChange={(next) => {
          onChange(next)
          setIngredients(next)
        }}
      />
    )
  }
  const page = await renderPage(<Ingredients />)
  /** The ingredients the form would save. */
  const ingredients = () => onChange.mock.lastCall?.[0] ?? initial
  return { ...page, ingredients }
}

/** Gives the rows a layout, which dnd-kit needs to find drop targets. */
function layOutRows() {
  within(screen.getByRole('table', { name: 'Zutaten' }))
    .getAllByRole('row')
    .slice(1)
    .forEach((row, index) => {
      vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, index * 50, 500, 50),
      )
    })
}

function ingredientField(row: number) {
  return screen.getByRole('textbox', { name: `Zutat ${row}` })
}

describe('IngredientTable in the recipe form', () => {
  it('identifies an unnamed ingredient and allows removing it', async () => {
    const { requests, scope } = createTestRecipeScope()
    const { user } = await renderPage(
      <RecipeForm
        onCancel={() => {}}
        onSaved={() => {}}
        scope={scope}
        suggestions={[]}
      />,
      { path: '/new' },
    )

    await user.type(
      screen.getByRole('textbox', { name: /Rezeptname/ }),
      'Suppe',
    )
    await user.type(screen.getByRole('textbox', { name: 'Menge 1' }), '2')
    expect(ingredientField(2)).toHaveValue('')
    await user.click(screen.getByRole('button', { name: 'Rezept speichern' }))

    expect(
      await screen.findByText('Zutat 1: Bitte eine Zutat eingeben.'),
    ).toBeVisible()
    expect(requests).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Zutat 1 entfernen' }))
    await user.click(screen.getByRole('button', { name: 'Rezept speichern' }))

    await waitFor(() =>
      expect(requests).toEqual([
        {
          method: 'POST',
          recipe: expect.objectContaining({ ingredients: [] }),
        },
      ]),
    )
  })

  it('does not mark an untouched empty ingredient row as an unsaved change', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    const { scope } = createTestRecipeScope()
    const { router } = await renderPage(
      <RecipeForm
        onCancel={() => {}}
        onSaved={() => {}}
        scope={scope}
        suggestions={[]}
      />,
      { path: '/new' },
    )
    expect(ingredientField(1)).toHaveValue('')

    await act(() => router.navigate({ to: '/' }))

    expect(router.state.location.pathname).toBe('/')
    expect(confirm).not.toHaveBeenCalled()
  })
})

describe('IngredientTable', () => {
  it('extends the empty ingredient field across the action column', async () => {
    const { user } = await renderTable()
    const emptyInput = ingredientField(1)
    const table = screen.getByRole('table', { name: 'Zutaten' })
    const emptyRow = within(table).getAllByRole('row')[1]
    expect(emptyInput.closest('td')).toHaveAttribute('colspan', '2')
    expect(within(emptyRow).getAllByRole('cell')).toHaveLength(3)

    await user.type(emptyInput, 'Salz')

    expect(emptyInput).toHaveFocus()
    expect(emptyInput.closest('td')).toHaveAttribute('colspan', '1')
    expect(within(emptyRow).getAllByRole('cell')).toHaveLength(4)
    expect(
      within(emptyRow).getByRole('button', { name: 'Zutat 1 entfernen' }),
    ).toBeVisible()
    const nextInput = ingredientField(2)
    const nextRow = within(table).getAllByRole('row')[2]
    expect(nextInput.closest('td')).toHaveAttribute('colspan', '2')
    expect(within(nextRow).getAllByRole('cell')).toHaveLength(3)
  })

  it('adds a row when selecting a unit after existing ingredients', async () => {
    const { ingredients, user } = await renderTable([
      { name: 'Salz', amount: null, unit: null },
    ])
    expect(ingredientField(1)).toHaveValue('Salz')

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Einheit 2' }),
      '7',
    )
    expect(ingredientField(3)).toHaveValue('')
    await user.type(ingredientField(2), 'Mehl')

    expect(ingredients()).toEqual([
      { name: 'Salz', amount: null, unit: null },
      { name: 'Mehl', amount: null, unit: '7' },
    ])
  })

  it('reorders ingredients by dragging a row with a touch pointer', async () => {
    const { ingredients } = await renderTable([
      { name: 'Salz', amount: '1', unit: null },
      { name: 'Mehl', amount: '2', unit: null },
      { name: 'Butter', amount: '3', unit: null },
    ])
    layOutRows()
    expect(
      screen.queryByRole('row', { name: 'Zutat 4 verschieben' }),
    ).not.toBeInTheDocument()
    const row = screen.getByRole('row', { name: 'Zutat 1 verschieben' })
    expect(
      screen.queryByRole('button', { name: 'Zutat 1 verschieben' }),
    ).not.toBeInTheDocument()

    fireEvent.pointerDown(ingredientField(1), {
      pointerId: 1,
      isPrimary: true,
      pointerType: 'touch',
      button: 0,
      clientX: 250,
      clientY: 25,
    })
    fireEvent.pointerMove(document, {
      pointerId: 1,
      isPrimary: true,
      pointerType: 'touch',
      clientX: 250,
      clientY: 40,
    })
    await waitFor(() => expect(row.style.transform).not.toBe(''))
    fireEvent.pointerMove(document, {
      pointerId: 1,
      isPrimary: true,
      pointerType: 'touch',
      clientX: 250,
      clientY: 125,
    })
    fireEvent.pointerUp(document, { pointerId: 1, pointerType: 'touch' })

    await waitFor(() => expect(ingredientField(3)).toHaveValue('Salz'))
    expect(ingredients()).toEqual([
      { name: 'Mehl', amount: '2', unit: null },
      { name: 'Butter', amount: '3', unit: null },
      { name: 'Salz', amount: '1', unit: null },
    ])
  })

  it('keeps the original order when keyboard dragging is cancelled', async () => {
    const { ingredients, user } = await renderTable([
      { name: 'Salz', amount: null, unit: null },
      { name: 'Mehl', amount: null, unit: null },
    ])
    layOutRows()

    screen.getByRole('row', { name: 'Zutat 2 verschieben' }).focus()
    await user.keyboard(' {ArrowUp}{Escape}')

    expect(ingredientField(1)).toHaveValue('Salz')
    expect(ingredientField(2)).toHaveValue('Mehl')
    expect(ingredients()).toEqual([
      { name: 'Salz', amount: null, unit: null },
      { name: 'Mehl', amount: null, unit: null },
    ])
  })

  it('keeps the unit selector and remove button interactive without dragging', async () => {
    const { user } = await renderTable([
      { name: 'Salz', amount: null, unit: null },
    ])
    const row = screen.getByRole('row', { name: 'Zutat 1 verschieben' })
    const unit = screen.getByRole('combobox', { name: 'Einheit 1' })

    for (const control of [
      unit,
      screen.getByRole('button', { name: 'Zutat 1 entfernen' }),
    ]) {
      fireEvent.pointerDown(control, {
        pointerId: 1,
        isPrimary: true,
        pointerType: 'mouse',
        button: 0,
        clientY: 10,
      })
      fireEvent.pointerMove(document, {
        pointerId: 1,
        isPrimary: true,
        pointerType: 'mouse',
        clientY: 50,
      })
      expect(row.style.transform).toBe('')
      fireEvent.pointerUp(document, { pointerId: 1, pointerType: 'mouse' })
    }

    await user.selectOptions(unit, '7')
    expect(unit).toHaveValue('7')
    await user.click(screen.getByRole('button', { name: 'Zutat 1 entfernen' }))
    expect(ingredientField(1)).toHaveValue('')
  })
})
