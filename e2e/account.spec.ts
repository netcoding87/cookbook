import { randomUUID } from 'node:crypto'
import { emailLink, expect, password, test } from './fixtures'

test('registers, confirms the email, signs in and signs out', async ({
  page,
}) => {
  const email = `e2e-${randomUUID()}@example.test`
  await page.goto('/')
  await page.getByRole('button', { name: 'Registrieren' }).click()
  await expect(
    page.getByRole('heading', { name: 'Konto erstellen' }),
  ).toBeVisible()
  await page.getByRole('textbox', { name: 'E-Mail-Adresse' }).fill(email)
  await page.getByRole('textbox', { name: 'Passwort' }).fill(password)
  await page.getByRole('button', { name: 'Registrieren' }).click()

  await expect(page.getByText('E-Mail bestätigen')).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Rezepte', level: 1 }),
  ).toBeHidden()

  // Confirming the address does not sign in (no auto sign-in).
  await page.goto(await emailLink(email, /verify-email/))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible()
  await page.getByRole('textbox', { name: 'E-Mail-Adresse' }).fill(email)
  await page.getByRole('textbox', { name: 'Passwort' }).fill(password)
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect(
    page.getByRole('heading', { name: 'Rezepte', level: 1 }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Benutzermenü' }).click()
  await page.getByRole('menuitem', { name: 'Abmelden' }).click()

  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Anmelden' })).toBeVisible()
})
