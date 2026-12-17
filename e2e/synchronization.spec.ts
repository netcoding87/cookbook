import { execFileSync } from 'node:child_process'
import { expect, test } from './fixtures'

/** Stops or starts the run's ElectricSQL container, keeping its port. */
function electric(command: 'start' | 'stop') {
  const id = process.env.E2E_ELECTRIC_CONTAINER_ID
  if (!id) throw new Error('E2E_ELECTRIC_CONTAINER_ID is not set')
  execFileSync('docker', [command, id], { stdio: 'ignore' })
}

test('keeps recipes readable but blocks changes while synchronization is down', async ({
  page,
  signedIn,
}) => {
  void signedIn
  test.setTimeout(150_000)
  await page.goto('/new')
  await page.getByRole('textbox', { name: 'Rezeptname' }).fill('Gulasch')
  await page.getByRole('button', { name: 'Rezept speichern' }).click()
  const recipe = page.getByRole('link', { name: 'Gulasch' })
  await expect(recipe).toBeVisible()
  const warning = page.getByRole('alert').filter({
    hasText: 'Rezepte werden gerade nicht synchronisiert.',
  })

  electric('stop')
  try {
    await expect(warning).toBeVisible({ timeout: 30_000 })
    await expect(recipe).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Rezept anlegen' }),
    ).toHaveAttribute('aria-disabled', 'true')
  } finally {
    electric('start')
  }

  await expect(warning).toBeHidden({ timeout: 30_000 })
  await expect(
    page.getByRole('link', { name: 'Rezept anlegen' }),
  ).not.toHaveAttribute('aria-disabled', 'true')
  await expect(recipe).toBeVisible()

  // An open form keeps its draft but cannot save during the outage.
  await recipe.click()
  await page.getByRole('link', { name: 'Bearbeiten' }).click()
  const name = page.getByRole('textbox', { name: 'Rezeptname' })
  const save = page.getByRole('button', { name: 'Rezept speichern' })
  await expect(save).toBeEnabled()
  electric('stop')
  try {
    await expect(warning).toBeVisible({ timeout: 30_000 })
    await name.fill('Rindergulasch')
    await expect(save).toBeDisabled()
  } finally {
    electric('start')
  }

  await expect(warning).toBeHidden({ timeout: 30_000 })
  await expect(name).toHaveValue('Rindergulasch')
  await save.click()
  await expect(
    page.getByRole('heading', { name: 'Rindergulasch' }),
  ).toBeVisible()
  await expect(page.getByText(/txId/)).toHaveCount(0)
})
