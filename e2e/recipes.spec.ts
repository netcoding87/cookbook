import { expect, test } from './fixtures'

test('creates, edits and deletes a recipe that a second tab follows live', async ({
  page,
  signedIn,
}) => {
  void signedIn
  // A second tab of the same session watches the overview and is never
  // reloaded: every change has to reach it through synchronization.
  const overview = await page.context().newPage()
  await overview.goto('/')
  await expect(
    overview.getByRole('heading', { name: 'Noch keine Rezepte vorhanden.' }),
  ).toBeVisible()

  await page.goto('/new')
  await page.getByRole('textbox', { name: 'Rezeptname' }).fill('Linsensuppe')
  await page.getByRole('textbox', { name: 'Menge 1' }).fill('200')
  await page.getByRole('combobox', { name: 'Einheit 1' }).selectOption('g')
  await page.getByRole('textbox', { name: 'Zutat 1' }).fill('Linsen')
  await page.getByRole('button', { name: 'Rezept speichern' }).click()

  await expect(
    page
      .getByRole('region', { name: /Benachrichtigungen/ })
      .getByText('Rezept erfolgreich gespeichert.'),
  ).toBeVisible()
  await expect(
    overview.getByRole('link', { name: 'Linsensuppe' }),
  ).toBeVisible()

  await page.getByRole('link', { name: 'Linsensuppe' }).click()
  await expect(
    page.getByRole('heading', { name: 'Linsensuppe', level: 2 }),
  ).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveText(['200 g Linsen'])
  await page.getByRole('link', { name: 'Bearbeiten' }).click()
  const name = page.getByRole('textbox', { name: 'Rezeptname' })
  await expect(name).toHaveValue('Linsensuppe')
  await name.fill('Rote Linsensuppe')
  await page.getByRole('button', { name: 'Rezept speichern' }).click()

  await expect(
    page.getByRole('heading', { name: 'Rote Linsensuppe', level: 2 }),
  ).toBeVisible()
  await expect(
    overview.getByRole('link', { name: 'Rote Linsensuppe' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Weitere Aktionen' }).click()
  await page.getByRole('menuitem', { name: 'Löschen' }).click()
  const confirmation = page.getByRole('alertdialog', {
    name: 'Rezept löschen?',
  })
  await confirmation.getByRole('button', { name: 'Löschen' }).click()

  await expect(page).toHaveURL(/\/$/)
  await expect(
    overview.getByRole('heading', { name: 'Noch keine Rezepte vorhanden.' }),
  ).toBeVisible()
})
