import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getEnabledSharedRecipeName,
  resolveSharedRecipeMetadata,
} from './shared-recipe.server'

const { limit, select } = vi.hoisted(() => ({
  limit: vi.fn(),
  select: vi.fn(),
}))

vi.mock('@/db', () => ({ db: { select } }))

beforeEach(() => {
  limit.mockReset()
  select.mockReset().mockImplementation(() => ({
    from: () => ({
      innerJoin: () => ({
        where: () => ({ limit }),
      }),
    }),
  }))
})

describe('getEnabledSharedRecipeName', () => {
  it('returns the current name for an enabled share', async () => {
    limit.mockResolvedValue([{ name: 'Soup' }])

    await expect(getEnabledSharedRecipeName('a'.repeat(43))).resolves.toBe(
      'Soup',
    )
    expect(select).toHaveBeenCalledOnce()
  })

  it('does not query for an invalid token', async () => {
    await expect(getEnabledSharedRecipeName('invalid')).resolves.toBeNull()
    expect(select).not.toHaveBeenCalled()
  })

  it('returns no name when no enabled share exists', async () => {
    limit.mockResolvedValue([])

    await expect(getEnabledSharedRecipeName('a'.repeat(43))).resolves.toBeNull()
  })

  it('propagates lookup failures', async () => {
    const failure = new Error('database unavailable')
    limit.mockRejectedValue(failure)

    await expect(getEnabledSharedRecipeName('a'.repeat(43))).rejects.toBe(
      failure,
    )
  })

  it('reports lookup failures without logging the token', async () => {
    const token = 'b'.repeat(43)
    limit.mockRejectedValue(new Error(token))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(resolveSharedRecipeMetadata(token)).resolves.toEqual({
      status: 'error',
    })
    expect(JSON.stringify(log.mock.calls)).not.toContain(token)
  })
})
