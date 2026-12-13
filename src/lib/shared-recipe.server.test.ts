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

describe('resolveSharedRecipeMetadata', () => {
  const token = 'c'.repeat(43)
  const recipe = {
    name: 'Apfelkuchen',
    subtitle: null,
    tags: ['Herbst'],
    category: '6',
    servings: null,
    preparationTime: '30 Min.',
    cookingTime: null,
    ingredients: [],
    preparations: '<p>Backen.</p>',
    source: null,
    hasImage: true,
  }

  it('returns the name and structured data with an absolute image link', async () => {
    limit.mockResolvedValue([recipe])

    const result = await resolveSharedRecipeMetadata(
      token,
      'https://cookbook.test',
    )

    expect(result).toMatchObject({
      status: 'available',
      recipeName: 'Apfelkuchen',
    })
    expect(
      result.status === 'available' && JSON.parse(result.structuredData),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Recipe',
      name: 'Apfelkuchen',
      image: `https://cookbook.test/api/shared-recipe-image?token=${token}`,
      recipeCategory: 'Kuchen',
      keywords: ['Herbst'],
      prepTime: 'PT30M',
      recipeInstructions: [{ '@type': 'HowToStep', text: 'Backen.' }],
    })
  })

  it('leaves the image out without a public origin or image', async () => {
    limit.mockResolvedValue([recipe])
    const withoutOrigin = await resolveSharedRecipeMetadata(token, undefined)
    limit.mockResolvedValue([{ ...recipe, hasImage: false }])
    const withoutImage = await resolveSharedRecipeMetadata(
      token,
      'https://cookbook.test',
    )

    for (const result of [withoutOrigin, withoutImage]) {
      expect(
        result.status === 'available' && JSON.parse(result.structuredData),
      ).not.toHaveProperty('image')
    }
  })

  it('returns no recipe data for unavailable shares', async () => {
    limit.mockResolvedValue([])

    await expect(resolveSharedRecipeMetadata(token)).resolves.toEqual({
      status: 'unavailable',
    })
    await expect(resolveSharedRecipeMetadata('invalid')).resolves.toEqual({
      status: 'unavailable',
    })
  })
})
