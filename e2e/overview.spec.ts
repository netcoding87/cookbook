import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'

async function createRecipe(page: Page, name: string, category: string) {
  await page.goto('/new')
  await page.getByRole('textbox', { name: 'Rezeptname' }).fill(name)
  await page.getByRole('combobox', { name: 'Kategorie' }).selectOption(category)
  await page.getByRole('button', { name: 'Rezept speichern' }).click()
  await expect(page.getByRole('link', { name })).toBeVisible()
}

test('finds recipes by search and filter and keeps them after a reload', async ({
  page,
  signedIn,
}) => {
  void signedIn
  await createRecipe(page, 'Kürbissuppe', 'Suppen')
  await createRecipe(page, 'Käsekuchen', 'Kuchen')
  await createRecipe(page, 'Tomatensuppe', 'Suppen')
  const tiles = page.getByRole('main').getByRole('listitem')
  await expect(tiles).toHaveCount(3)

  await page
    .getByRole('searchbox', { name: 'Rezepte durchsuchen' })
    .fill('kuchen')
  await expect(tiles).toHaveText([/Käsekuchen/])

  await page.getByRole('button', { name: 'Suche leeren' }).click()
  await expect(tiles).toHaveCount(3)
  await page.getByRole('button', { name: 'Filter' }).click()
  const filters = page.getByRole('dialog', { name: 'Filter' })
  await filters.getByText('Suppen', { exact: true }).click()
  await filters.getByRole('button', { name: 'Filter anwenden' }).click()
  await expect(tiles).toHaveCount(2)
  await expect(tiles.filter({ hasText: 'Käsekuchen' })).toHaveCount(0)

  await page.reload()
  await expect(tiles).toHaveCount(2)
  await expect(tiles).toContainText(['Kürbissuppe', 'Tomatensuppe'])
})
