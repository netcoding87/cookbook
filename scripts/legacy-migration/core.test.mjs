// @vitest-environment node
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { prepareImport, readDatabase, recipeId } from './core.mjs'
import { existingRecipes, writeRecipes } from './migrate.mjs'

function records() {
  return {
    categories: [{ _id: '1', name: 'Hauptgerichte', parent: '0' }],
    measures: [
      { _id: '1', name: '' },
      { _id: '7', name: 'g' },
    ],
    recipes: [
      {
        _id: 'old-id',
        title: 'Recipe',
        tags: 'one, two',
        ranking: 0,
        difficulty: 2,
        category: '1',
        ingredients: [
          { ingredient: 'Flour', measure: '7', amount: '100' },
          { ingredient: 'Egg', measure: '1' },
        ],
      },
    ],
    images: [],
  }
}

describe('legacy migration', () => {
  it('reads append-only updates and rejects corrupt records', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cookbook-reader-test-'))
    try {
      const file = join(dir, 'recipes.db')
      await writeFile(
        file,
        [
          '{"_id":"a","value":1}',
          '{"_id":"b","value":2}',
          '{"_id":"a","value":3}',
          '{"_id":"b","$$deleted":true}',
          '',
        ].join('\n'),
      )
      expect(await readDatabase(file)).toEqual([{ _id: 'a', value: 3 }])
      await writeFile(file, '{"_id":"a"}\ninvalid\n')
      await expect(readDatabase(file)).rejects.toThrow()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  describe.skipIf(!process.env.MIGRATION_TEST_DATABASE_URL)(
    'PostgreSQL migration',
    () => {
      it('inserts, replaces images, increments revisions and rejects stale updates', async () => {
        const client = new pg.Client({
          connectionString: process.env.MIGRATION_TEST_DATABASE_URL,
        })
        const schema = `migration_test_${randomUUID().replaceAll('-', '')}`
        await client.connect()
        try {
          await client.query(`CREATE SCHEMA "${schema}"`)
          await client.query(`SET search_path TO "${schema}"`)
          await client.query(`
            CREATE TABLE "user" (id text PRIMARY KEY, email text NOT NULL, email_verified boolean NOT NULL);
            CREATE TABLE recipes (
              id uuid PRIMARY KEY, user_id text NOT NULL REFERENCES "user"(id),
              name text NOT NULL, subtitle text, tags jsonb NOT NULL,
              category text, rating integer, difficulty text, servings text,
              preparation_time text, cooking_time text, rest_time text,
              ingredients jsonb NOT NULL, preparations text, source text,
              revision integer NOT NULL DEFAULT 1, has_image boolean NOT NULL DEFAULT false
            );
            CREATE TABLE recipe_image (
              recipe_id uuid PRIMARY KEY REFERENCES recipes(id),
              data bytea NOT NULL, content_type text NOT NULL
            );
            INSERT INTO "user" VALUES ('account', 'account@example.test', true);
          `)
          const input = records()
          const png = await sharp({
            create: {
              width: 1,
              height: 1,
              channels: 3,
              background: '#fff',
            },
          })
            .png()
            .toBuffer()
          input.images.push({
            _id: 'image',
            recipe: 'old-id',
            image: `data:image/png;base64,${png.toString('base64')}`,
          })
          const batch = await prepareImport(input, 'account')
          await writeRecipes(
            client,
            'account',
            'account@example.test',
            batch,
            [],
          )
          const before = await existingRecipes(client, 'account', batch)
          expect(before).toEqual([`${batch[0].recipe.id}:1`])
          expect(
            (await client.query('SELECT data FROM recipe_image')).rows[0].data,
          ).toEqual(png)

          batch[0].recipe.name = 'Updated'
          batch[0].image = null
          await writeRecipes(
            client,
            'account',
            'account@example.test',
            batch,
            before,
          )
          expect(
            (
              await client.query(
                'SELECT name, revision, has_image FROM recipes',
              )
            ).rows,
          ).toEqual([{ name: 'Updated', revision: 2, has_image: false }])
          expect(
            (await client.query('SELECT * FROM recipe_image')).rowCount,
          ).toBe(0)
          await expect(
            writeRecipes(
              client,
              'account',
              'account@example.test',
              batch,
              before,
            ),
          ).rejects.toThrow('Target recipes changed')
          expect(
            (await client.query('SELECT revision FROM recipes')).rows[0]
              .revision,
          ).toBe(2)
          const current = await existingRecipes(client, 'account', batch)
          await client.query(
            `UPDATE "user" SET email = 'changed@example.test' WHERE id = 'account'`,
          )
          await expect(
            writeRecipes(
              client,
              'account',
              'account@example.test',
              batch,
              current,
            ),
          ).rejects.toThrow('Target account or verification changed')
        } finally {
          await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`)
          await client.end()
        }
      })
    },
  )

  it('maps all recipe fields and validates image bytes', async () => {
    const input = records()
    const png = await sharp({
      create: { width: 1, height: 1, channels: 3, background: '#fff' },
    })
      .png()
      .toBuffer()
    input.images.push({
      _id: 'image-id',
      recipe: 'old-id',
      image: `data:image/png;name=image.png;base64,${png.toString('base64')}`,
    })
    const [result] = await prepareImport(input, 'account')
    expect(result.recipe).toMatchObject({
      id: recipeId('account', 'old-id'),
      name: 'Recipe',
      tags: ['one', 'two'],
      rating: null,
      difficulty: 'hard',
      category: '1',
      ingredients: [
        { name: 'Flour', amount: '100', unit: '7' },
        { name: 'Egg', amount: null, unit: null },
      ],
      hasImage: true,
    })
    expect(result.image).toEqual({ data: png, contentType: 'image/png' })
    expect(recipeId('other-account', 'old-id')).not.toBe(result.recipe.id)
    expect(recipeId('account', 'other-id')).not.toBe(result.recipe.id)
  })

  it('rejects unknown catalogs, orphan images, and invalid recipes together', async () => {
    const input = records()
    input.measures[1].name = 'different'
    input.recipes[0].difficulty = 9
    input.images.push({ _id: 'image', recipe: 'missing', image: 'invalid' })
    try {
      await prepareImport(input, 'account')
      expect.fail('Expected validation failure')
    } catch (error) {
      expect(error).toBeInstanceOf(AggregateError)
      expect(error.errors.join('\n')).toMatch(/Unmapped unit 7/)
      expect(error.errors.join('\n')).toMatch(/Invalid recipe old-id/)
      expect(error.errors.join('\n')).toMatch(/Invalid image image/)
      expect(error.errors.join('\n')).toMatch(
        /Image references missing recipe missing/,
      )
    }
  })

  it('rolls back if an already confirmed recipe changed', async () => {
    const calls = []
    const client = {
      query: async (sql) => {
        calls.push(sql)
        if (sql.includes('FROM "user"')) return { rowCount: 1 }
        if (sql.includes('SELECT id, user_id, revision')) {
          return { rows: [{ id: 'id', user_id: 'account', revision: 2 }] }
        }
        return { rowCount: 1, rows: [] }
      },
    }
    const list = [{ recipe: { id: 'id' } }]
    expect(await existingRecipes(client, 'account', list)).toEqual(['id:2'])
    await expect(
      writeRecipes(client, 'account', 'account@example.test', list, ['id:1']),
    ).rejects.toThrow('Target recipes changed')
    expect(calls.at(-1)).toBe('ROLLBACK')
    expect(calls.some((sql) => sql.includes('INSERT INTO recipes'))).toBe(false)
  })
})
