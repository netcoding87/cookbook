import { expect, inject, it } from 'vitest'
import { isPhotoImportEnabled } from '@/lib/recipe-import/recognition-config.server'

it('uses an isolated database with optional features disabled', () => {
  const database = new URL(process.env.DATABASE_URL ?? '')
  expect(database.host).toBe(new URL(inject('adminDatabaseUrl')).host)
  expect(database.pathname).toMatch(/^\/cookbook_[0-9a-f]{12}$/)
  expect(process.env.ELECTRIC_URL).toBe(inject('electricUrl'))
  expect(isPhotoImportEnabled()).toBe(false)
})
