import { expect, test } from './fixtures'

test('shares a recipe read-only with an anonymous visitor until disabled', async ({
  browser,
  page,
  signedIn,
}) => {
  void signedIn
  await page.goto('/new')
  await page.getByRole('textbox', { name: 'Rezeptname' }).fill('Apfelkuchen')
  await page.getByRole('textbox', { name: 'Zutat 1' }).fill('Äpfel')
  await page.getByRole('button', { name: 'Rezept speichern' }).click()
  await page.getByRole('link', { name: 'Apfelkuchen' }).click()

  const sharing = page.getByRole('checkbox', {
    name: 'Rezept über Link teilen',
  })
  await expect(sharing).toBeEnabled()
  await page.getByText('Rezept über Link teilen', { exact: true }).click()
  await expect(sharing).toBeChecked()
  const link = await page
    .getByRole('textbox', { name: 'Rezeptlink' })
    .inputValue()
  expect(link).toMatch(/\/share\/[\w-]+$/)

  // A separate context has no session: the visitor is anonymous.
  const visitor = await browser.newContext()
  const shared = await visitor.newPage()
  await shared.goto(link)
  await expect(
    shared.getByRole('heading', { name: 'Apfelkuchen' }),
  ).toBeVisible()
  await expect(shared.getByText('Äpfel')).toBeVisible()
  await expect(shared.getByRole('link', { name: 'Bearbeiten' })).toHaveCount(0)
  await expect(
    shared.getByRole('button', { name: 'Weitere Aktionen' }),
  ).toHaveCount(0)
  const sync = await shared.request.get('/api/electric/recipes?offset=-1')
  expect(sync.status()).toBe(401)

  await page.getByText('Rezept über Link teilen', { exact: true }).click()
  await expect(sharing).not.toBeChecked()

  await shared.reload()
  await expect(
    shared.getByRole('heading', {
      name: 'Das geteilte Rezept ist nicht verfügbar.',
    }),
  ).toBeVisible()
  await expect(shared.getByText('Äpfel')).toHaveCount(0)
  await visitor.close()
})
