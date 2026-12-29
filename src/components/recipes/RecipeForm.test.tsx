// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTestRecipeScope } from '@/test/recipes'
import { renderPage } from '@/test/render'
import { baseStyle } from '@/test/styles'
import { RecipeEditorPage } from './RecipeEditorPage'
import { RecipeForm } from './RecipeForm'
import type { RecipeScope } from '@/db/collections'
import type { Recipe } from '@/lib/recipe'

const jodit = vi.hoisted(() => ({
  config: null as { buttons?: Array<string>; width?: string } | null,
}))

vi.mock('jodit-react', async () => {
  const React = await import('react')
  return {
    default: ({
      config,
      onChange,
      value,
    }: {
      config?: { buttons?: Array<string>; width?: string }
      onChange?: (value: string) => void
      value?: string
    }) => {
      jodit.config = config ?? null
      return React.createElement('div', {
        'aria-label': 'Zubereitung',
        'aria-multiline': 'true',
        className: 'jodit-wysiwyg',
        contentEditable: true,
        dangerouslySetInnerHTML: { __html: value ?? '' },
        onInput: (event: React.FormEvent<HTMLDivElement>) =>
          onChange?.(event.currentTarget.innerHTML),
        role: 'textbox',
      })
    },
  }
})

const soup: Recipe = {
  id: 'c0ad6b0a-a003-40b5-b9a2-65a832f0be82',
  name: 'Suppe',
  revision: 1,
  tags: ['vegan'],
}
const otherSoup: Recipe = {
  id: 'd0ad6b0a-a003-40b5-b9a2-65a832f0be82',
  name: 'Suppe',
  revision: 2,
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  jodit.config = null
  Reflect.deleteProperty(URL, 'createObjectURL')
  Reflect.deleteProperty(URL, 'revokeObjectURL')
})

/** Renders the form on its own, as the editor page does for `recipe`. */
async function renderForm(scope: RecipeScope, recipe?: Recipe) {
  const onCancel = vi.fn()
  const onSaved = vi.fn()
  const page = await renderPage(
    <RecipeForm
      onCancel={onCancel}
      onSaved={onSaved}
      recipe={recipe}
      scope={scope}
      suggestions={[]}
    />,
    { path: recipe ? `/${recipe.id}/edit` : '/new' },
  )
  return { ...page, onCancel, onSaved }
}

describe('RecipeForm closing actions', () => {
  it('places cancel before save, so save is rightmost on wide displays and on top on narrow displays', async () => {
    const { scope } = createTestRecipeScope()
    await renderForm(scope)

    const cancel = screen.getByRole('button', { name: 'Abbrechen' })
    const save = screen.getByRole('button', { name: 'Rezept speichern' })
    expect(cancel.parentElement).toBe(save.parentElement)
    expect(
      cancel.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(baseStyle(cancel.parentElement!)).toMatchObject({
      'flex-direction': 'column-reverse',
      'justify-content': 'flex-end',
    })
  })
})

describe('RecipeForm fields', () => {
  it('edits the selected recipe, clears the rating, reorders ingredients and reuses tags', async () => {
    const { requests, scope } = createTestRecipeScope({
      recipes: [soup, otherSoup],
    })
    // The editor page offers the tags of the session's recipes.
    const { router, user } = await renderPage(
      <RecipeEditorPage recipeId={otherSoup.id} scope={scope} />,
      { path: `/${otherSoup.id}/edit` },
    )
    expect(
      await screen.findByRole('textbox', { name: /Rezeptname/ }),
    ).toHaveValue('Suppe')
    await waitFor(() =>
      expect(
        document.querySelector('option[value="vegan"]'),
      ).toBeInTheDocument(),
    )

    const ratingGroup = screen.getByRole('radiogroup', { name: 'Bewertung' })
    const fourStarRating = within(ratingGroup).getByRole('radio', {
      name: /4/,
    })
    await user.click(fourStarRating)
    expect(fourStarRating).toHaveAttribute('aria-checked', 'true')
    await user.click(
      screen.getByRole('button', { name: 'Bewertung entfernen' }),
    )

    const difficultyGroup = screen.getByRole('radiogroup', {
      name: 'Schwierigkeit',
    })
    expect(screen.getByText('Schwierigkeit')).toBeVisible()
    expect(
      within(difficultyGroup).queryByRole('radio', { name: 'Keine' }),
    ).not.toBeInTheDocument()
    const mediumDifficulty = within(difficultyGroup).getByRole('radio', {
      name: 'Mittel',
    })
    await user.click(mediumDifficulty)
    expect(mediumDifficulty).toBeChecked()
    expect(
      screen.queryByRole('button', { name: 'Schwierigkeit entfernen' }),
    ).not.toBeInTheDocument()

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Kategorie' }),
      '11',
    )
    await user.type(
      screen.getByLabelText('Anzahl der Portionen'),
      '2–3 Personen',
    )

    const tags = screen.getByLabelText('Tags')
    await user.type(tags, 'vegan')
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByLabelText('Tags')).toHaveValue(''))
    expect(screen.getByLabelText('Tags')).toHaveFocus()
    await user.type(screen.getByLabelText('Tags'), 'temporär')
    expect(screen.getByLabelText('Tags')).toHaveValue('temporär')
    await user.keyboard('{Enter}')
    await user.click(
      screen.getByRole('button', { name: 'Tag temporär entfernen' }),
    )

    const table = screen.getByRole('table', { name: 'Zutaten' })
    expect(table).toBeVisible()
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((heading) => heading.textContent),
    ).toEqual(['Menge', 'Einheit', 'Zutat', ''])
    expect(
      screen.queryByRole('button', { name: 'Zutat hinzufügen' }),
    ).not.toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: 'Zutat 1' }), 'Salz')
    expect(screen.getByRole('textbox', { name: 'Zutat 2' })).toHaveValue('')
    await user.type(screen.getByRole('textbox', { name: 'Zutat 2' }), 'Mehl')
    expect(screen.getByRole('textbox', { name: 'Zutat 3' })).toHaveValue('')
    await user.type(
      screen.getByRole('textbox', { name: 'Menge 2' }),
      'eine Tasse',
    )
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Einheit 2' }),
      '7',
    )

    within(table)
      .getAllByRole('row')
      .slice(1)
      .forEach((row, index) => {
        vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(
          new DOMRect(0, index * 50, 500, 50),
        )
      })
    screen.getByRole('row', { name: 'Zutat 2 verschieben' }).focus()
    await user.keyboard(' {ArrowUp} ')
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Zutat 1' })).toHaveValue(
        'Mehl',
      ),
    )
    expect(
      screen.getByRole('row', { name: 'Zutat 1 verschieben' }),
    ).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Rezept speichern' }))

    // The server accepts only the loaded revision 2 and stores revision 3.
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/${otherSoup.id}`),
    )
    expect(requests).toEqual([
      {
        method: 'PUT',
        recipe: expect.objectContaining({
          id: otherSoup.id,
          revision: 3,
          category: '11',
          rating: null,
          difficulty: 'medium',
          servings: '2–3 Personen',
          tags: ['vegan'],
          ingredients: [
            { name: 'Mehl', amount: 'eine Tasse', unit: '7' },
            { name: 'Salz', amount: null, unit: null },
          ],
        }),
      },
    ])
  })
})

describe('RecipeForm preparation and image', () => {
  it('edits formatted preparation and removes an existing image', async () => {
    const recipe: Recipe = {
      ...soup,
      preparations:
        '<p>Vorheizen</p><ul><li><p>Rühren</p></li></ul><ol><li><p>Backen</p></li></ol>',
      hasImage: true,
    }
    const { requests, scope, serverRecipes } = createTestRecipeScope({
      recipes: [recipe],
    })
    // Without the editor page nothing subscribes to the collection yet.
    await scope.collection.preload()
    const { onSaved, user } = await renderForm(scope, recipe)

    const editor = screen.getByRole('textbox', { name: 'Zubereitung' })
    expect(jodit.config).toMatchObject({
      buttons: ['bold', 'italic', 'underline', 'ul', 'ol'],
      width: '100%',
    })
    expect(editor).toHaveTextContent('Vorheizen')
    const unorderedList = within(editor).getByText('Rühren').closest('ul')
    const orderedList = within(editor).getByText('Backen').closest('ol')
    if (!unorderedList || !orderedList) throw new Error('Expected recipe lists')
    expect(window.getComputedStyle(unorderedList).listStyleType).toBe('disc')
    expect(window.getComputedStyle(orderedList).listStyleType).toBe('decimal')
    fireEvent.input(editor, { target: { innerHTML: '<p>Fertig</p>' } })

    expect(screen.getByAltText('Vorschau des Rezeptbildes')).toHaveAttribute(
      'src',
      expect.stringContaining(recipe.id),
    )
    expect(
      screen.queryByText('Bild hierher ziehen oder durchsuchen'),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bild ändern' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Bild entfernen' }))
    await user.click(screen.getByRole('button', { name: 'Rezept speichern' }))

    // The server accepts only the loaded revision 1.
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce())
    expect(requests).toEqual([
      {
        method: 'PUT',
        recipe: expect.objectContaining({
          preparations: '<p>Fertig</p>',
          hasImage: false,
          revision: 2,
        }),
      },
    ])
    expect(serverRecipes()[0].preparations).toBe('<p>Fertig</p>')
  })

  it('shows the drag-and-drop upload area without a metadata notice', async () => {
    const { scope } = createTestRecipeScope()
    await renderForm(scope)

    expect(
      screen.getByText('Bild hierher ziehen oder durchsuchen'),
    ).toBeVisible()
    expect(screen.getByText('PNG, JPG, GIF oder WebP bis 10 MiB')).toBeVisible()
    expect(screen.getByLabelText('Rezeptbild')).toHaveAttribute('type', 'file')
    expect(
      screen.queryByText(/Standortdaten|Metadaten|metadata/i),
    ).not.toBeInTheDocument()
  })

  it('changes and removes a selected recipe image', async () => {
    Object.assign(URL, {
      createObjectURL: vi
        .fn()
        .mockReturnValueOnce('blob:first')
        .mockReturnValueOnce('blob:second'),
      revokeObjectURL: vi.fn(),
    })
    const { scope } = createTestRecipeScope()
    const { user } = await renderForm(scope)

    const fileInput = screen.getByLabelText('Rezeptbild')
    await user.upload(
      fileInput,
      new File(['first'], 'first.png', { type: 'image/png' }),
    )
    expect(
      await screen.findByAltText('Vorschau des Rezeptbildes'),
    ).toHaveAttribute('src', 'blob:first')

    await user.click(screen.getByRole('button', { name: 'Bild ändern' }))
    await user.upload(
      fileInput,
      new File(['second'], 'second.png', { type: 'image/png' }),
    )
    expect(
      await screen.findByAltText('Vorschau des Rezeptbildes'),
    ).toHaveAttribute('src', 'blob:second')

    await user.click(screen.getByRole('button', { name: 'Bild entfernen' }))
    expect(
      screen.queryByAltText('Vorschau des Rezeptbildes'),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText('Bild hierher ziehen oder durchsuchen'),
    ).toBeVisible()
  })
})
