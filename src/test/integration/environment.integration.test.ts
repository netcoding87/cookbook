import { expect, inject, it } from 'vitest'
import { isPhotoImportEnabled } from '@/lib/recipe-import/recognition-config.server'

it('uses the disposable database with optional features disabled', () => {
  expect(process.env.DATABASE_URL).toBe(inject('databaseUrl'))
  expect(process.env.ELECTRIC_URL).toBe(inject('electricUrl'))
  expect(isPhotoImportEnabled()).toBe(false)
})
