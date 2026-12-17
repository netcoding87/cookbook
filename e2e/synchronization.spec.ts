import { execFileSync } from 'node:child_process'
import { expect, test } from './fixtures'

/** Stops or starts the run's ElectricSQL container, keeping its port. */
function electric(command: 'start' | 'stop') {
  const id = process.env.E2E_ELECTRIC_CONTAINER_ID
  if (!id) throw new Error('E2E_ELECTRIC_CONTAINER_ID is not set')
  execFileSync('docker', [command, id], { stdio: 'ignore' })
}

// Known defect, fixed in a separate change: the ElectricSQL client retries
// network errors and 5xx responses silently and forever, so the app never
// learns that ElectricSQL is down. No warning appears, changes stay
// possible, and a save that reached the database reports
// "Timeout waiting for txId". This journey describes the specified behavior
// and is enabled with that fix.
test.fixme('keeps recipes readable but blocks changes while synchronization is down', async ({
  page,
  signedIn,
}) => {
  void signedIn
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
})
