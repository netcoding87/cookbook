import sharp from 'sharp'
import { expect, test } from './fixtures'

test('shows an uploaded recipe image in the reading view', async ({
  page,
  signedIn,
}) => {
  void signedIn
  const image = await sharp({
    create: { background: '#ca6041', channels: 3, height: 40, width: 60 },
  })
    .png()
    .toBuffer()

  await page.goto('/new')
  await page.getByRole('textbox', { name: 'Rezeptname' }).fill('Tomatensalat')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Rezeptbild auswählen' }).click()
  await (
    await chooser
  ).setFiles({ buffer: image, mimeType: 'image/png', name: 'salat.png' })
  await page.getByRole('button', { name: 'Rezept speichern' }).click()
  await page.getByRole('link', { name: 'Tomatensalat' }).click()

  const picture = page.getByRole('img', { name: 'Tomatensalat', exact: true })
  await expect(picture).toBeVisible()
  await expect
    .poll(() =>
      picture.evaluate((element: HTMLImageElement) => element.naturalWidth),
    )
    .toBeGreaterThan(0)
})
