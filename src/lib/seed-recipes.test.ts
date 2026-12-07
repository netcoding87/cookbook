import { describe, expect, it, vi } from 'vitest'
import { localSeedDatabaseUrl, seedRecipes } from './seed-recipes'
import { recipeSchema } from './recipe'
import type { Recipe } from './recipe'

function fakeDatabase() {
  const recipes = new Map<string, { userId: string; recipe: Recipe }>()
  const users = new Map([
    ['first@example.test', 'first-user'],
    ['second@example.test', 'second-user'],
  ])
  const query = vi.fn((sql: string, values: Array<unknown> = []) => {
    if (sql === 'SELECT id FROM "user" WHERE email = $1') {
      const id =
        typeof values[0] === 'string' ? users.get(values[0]) : undefined
      return Promise.resolve({ rows: id ? [{ id }] : [] })
    }
    if (sql.startsWith('INSERT INTO recipes')) {
      const [
        id,
        userId,
        name,
        subtitle,
        category,
        difficulty,
        rating,
        servings,
        preparationTime,
        cookingTime,
        restTime,
        tags,
        ingredients,
        preparations,
        source,
      ] = values
      if (
        typeof id !== 'string' ||
        typeof userId !== 'string' ||
        typeof name !== 'string'
      )
        throw new Error('Invalid seed insert')
      if (recipes.has(id)) return Promise.resolve({ rows: [] })
      const recipe = recipeSchema.parse({
        id,
        name,
        subtitle,
        category,
        difficulty,
        rating,
        servings,
        preparationTime,
        cookingTime,
        restTime,
        tags: JSON.parse(String(tags)),
        ingredients: JSON.parse(String(ingredients)),
        preparations,
        source,
      })
      recipes.set(id, { userId, recipe })
      return Promise.resolve({ rows: [{ id }] })
    }
    if (sql === 'SELECT user_id FROM recipes WHERE id = $1') {
      const recipe =
        typeof values[0] === 'string' ? recipes.get(values[0]) : undefined
      return Promise.resolve({
        rows: recipe ? [{ user_id: recipe.userId }] : [],
      })
    }
    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql))
      return Promise.resolve({ rows: [] })
    throw new Error(`Unexpected query: ${sql}`)
  })
  return { client: { query }, recipes, query }
}

describe('local recipe seed', () => {
  it('accepts only local PostgreSQL URLs without connection overrides', () => {
    expect(
      localSeedDatabaseUrl('postgresql://user:pass@localhost:15432/cookbook'),
    ).toBe('postgresql://user:pass@localhost:15432/cookbook')
    expect(localSeedDatabaseUrl('postgresql://user:pass@[::1]/cookbook')).toBe(
      'postgresql://user:pass@[::1]/cookbook',
    )
    for (const value of [
      undefined,
      'not a url',
      'https://localhost/cookbook',
      'postgresql://user:pass@remote.example/cookbook',
      'postgresql://user:pass@localhost/cookbook?host=remote.example',
      'postgresql://user:pass@localhost/',
    ])
      expect(() => localSeedDatabaseUrl(value)).toThrow()
  })

  it('seeds each user independently, preserves edits, and restores missing samples', async () => {
    const { client, recipes } = fakeDatabase()
    expect(await seedRecipes(client, 'first@example.test')).toBe(10)
    const firstId = [...recipes.keys()][0]
    const firstRecipe = recipes.get(firstId)!.recipe
    recipes.set(firstId, {
      userId: 'first-user',
      recipe: { ...firstRecipe, name: 'Edited sample' },
    })
    expect(await seedRecipes(client, 'first@example.test')).toBe(0)
    expect(recipes.get(firstId)?.recipe.name).toBe('Edited sample')
    recipes.delete(firstId)
    expect(await seedRecipes(client, 'first@example.test')).toBe(1)
    expect(await seedRecipes(client, 'second@example.test')).toBe(10)
    expect(recipes.size).toBe(20)
    expect(
      [...recipes.values()].filter((item) => item.userId === 'first-user'),
    ).toHaveLength(10)
    expect(
      [...recipes.values()].filter((item) => item.userId === 'second-user'),
    ).toHaveLength(10)
  })

  it('seeds varied recipe details and leaves some optional values unset', async () => {
    const { client, recipes } = fakeDatabase()
    await seedRecipes(client, 'first@example.test')
    const seededRecipes = [...recipes.values()].map(({ recipe }) => recipe)
    const tomatoSoup = seededRecipes.find(
      (recipe) => recipe.name === 'Tomatensuppe',
    )
    const chocolateCream = seededRecipes.find(
      (recipe) => recipe.name === 'Schokoladencreme',
    )
    const lemonade = seededRecipes.find(
      (recipe) => recipe.name === 'Beerenlimonade',
    )

    expect(tomatoSoup).toMatchObject({
      subtitle: 'Mit frischem Basilikum',
      servings: '4 Portionen',
      preparationTime: '15 Minuten',
      cookingTime: '25 Minuten',
      restTime: null,
      tags: ['vegetarisch', 'saisonal'],
      source: 'Familienrezept',
    })
    expect(tomatoSoup?.ingredients).toEqual(
      expect.arrayContaining([
        { name: 'Tomaten', amount: '800', unit: '7' },
        { name: 'Zwiebel', amount: '1', unit: '14' },
      ]),
    )
    expect(chocolateCream).toMatchObject({
      subtitle: null,
      cookingTime: null,
      restTime: '2 Stunden',
      source: 'Familienrezept',
    })
    expect(lemonade).toMatchObject({
      cookingTime: null,
      restTime: null,
      ingredients: expect.arrayContaining([
        { name: 'Minze', amount: null, unit: null },
      ]),
    })
    expect(seededRecipes.every((recipe) => recipe.hasImage === undefined)).toBe(
      true,
    )
  })

  it('rolls back if the requested user does not exist', async () => {
    const { client, query, recipes } = fakeDatabase()
    await expect(seedRecipes(client, 'missing@example.test')).rejects.toThrow(
      'No user exists',
    )
    expect(recipes.size).toBe(0)
    expect(query).toHaveBeenLastCalledWith('ROLLBACK')
  })

  it('rejects a conflicting sample owned by another user', async () => {
    const { client, query, recipes } = fakeDatabase()
    await seedRecipes(client, 'first@example.test')
    const firstId = [...recipes.keys()][0]
    const firstRecipe = recipes.get(firstId)!.recipe
    recipes.set(firstId, {
      userId: 'other-user',
      recipe: { ...firstRecipe, name: 'Another recipe' },
    })
    await expect(seedRecipes(client, 'first@example.test')).rejects.toThrow(
      'belongs to another user',
    )
    expect(query).toHaveBeenLastCalledWith('ROLLBACK')
    expect(recipes.get(firstId)?.recipe.name).toBe('Another recipe')
  })
})
