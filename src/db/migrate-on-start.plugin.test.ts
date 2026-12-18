import { describe, expect, it, vi } from 'vitest'
import { createMigrationPlugin } from './migrate-on-start.plugin'

describe('createMigrationPlugin', () => {
  it('stays pending until the migration resolved in production', async () => {
    let finish = () => {}
    const migration = new Promise<void>((resolve) => {
      finish = resolve
    })
    const migrate = vi.fn(() => migration)
    let settled = false

    const result = createMigrationPlugin({ dev: false, migrate })()
    expect(migrate).toHaveBeenCalledOnce()
    expect(typeof result?.then).toBe('function')
    const done = result?.then(() => {
      settled = true
    })
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(settled).toBe(false)

    finish()
    await done
    expect(settled).toBe(true)
  })

  it('does not migrate in the development server', () => {
    const migrate = vi.fn(() => Promise.resolve())

    const result = createMigrationPlugin({ dev: true, migrate })()

    expect(result).toBeUndefined()
    expect(migrate).not.toHaveBeenCalled()
  })
})
