import { describe, expect, it, vi } from 'vitest'
import { getSharedRecipeHead } from './share.$token'

const { limit } = vi.hoisted(() => ({ limit: vi.fn() }))

vi.mock('@/db', () => ({
  db: {
    select: () => ({
      from: () => ({
        innerJoin: () => ({
          where: () => ({ limit }),
        }),
      }),
    }),
  },
}))

describe('shared recipe head metadata', () => {
  it('uses the recipe name in both titles without altering special characters', () => {
    const title = 'Cookbook - Bread <& "Toast"'

    expect(
      getSharedRecipeHead({
        status: 'available',
        recipeName: 'Bread <& "Toast"',
      }),
    ).toEqual({
      meta: [{ title }, { property: 'og:title', content: title }],
    })
  })

  it.each([
    undefined,
    { status: 'unavailable' as const },
    { status: 'error' as const },
  ])('uses generic titles when metadata is unavailable or failed', (data) => {
    expect(getSharedRecipeHead(data)).toEqual({
      meta: [
        { title: 'Cookbook' },
        { property: 'og:title', content: 'Cookbook' },
      ],
    })
  })
})
