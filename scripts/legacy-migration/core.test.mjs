// @vitest-environment node
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes, randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import pg from 'pg'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { maxRecipeImageBytes } from '../../src/lib/recipe-image.server.ts'
import { prepareImport, readDatabase, recipeId } from './core.mjs'
import {
  backupLegacyDirectory,
  dockerBridge,
  existingRecipes,
  resolveLegacyDirectory,
  writeRecipes,
} from './migrate.mjs'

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

function startLocalRelay(port, options) {
  return spawn(
    process.execPath,
    [
      '-e',
      `const socket = require('node:net').connect(${Number(port)}, '127.0.0.1')
       process.stdin.pipe(socket)
       socket.pipe(process.stdout)
       socket.on('error', (error) => { console.error(error.message); process.exitCode = 1 })`,
    ],
    options,
  )
}

describe('legacy migration', () => {
  it('relays binary traffic through the Docker SSH command on a private socket', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cookbook-bridge-test-'))
    const target = createServer((socket) => socket.pipe(socket))
    await new Promise((resolve) => target.listen(0, '127.0.0.1', resolve))
    const port = String(target.address().port)
    let bridge
    try {
      bridge = await dockerBridge(
        'example.test',
        'database.1.task',
        port,
        join(dir, 'ssh.sock'),
        join(dir, 'db.sock'),
        (command, args, options) => {
          expect(command).toBe('ssh')
          expect(args.slice(0, 9)).toEqual([
            '-S',
            join(dir, 'ssh.sock'),
            '-T',
            'example.test',
            'docker',
            'exec',
            '-i',
            'database.1.task',
            'bash',
          ])
          expect(args.at(-1)).toContain(`/dev/tcp/127.0.0.1/${port}`)
          return startLocalRelay(port, options)
        },
      )
      const socket = bridge.stream()
      socket.connect(5432, 'certificate.example.test')
      await new Promise((resolve, reject) => {
        socket.once('error', reject)
        socket.once('connect', resolve)
      })
      const data = Buffer.from([0, 1, 255, 10, 0, 42])
      const received = new Promise((resolve, reject) => {
        socket.once('error', reject)
        socket.once('data', resolve)
      })
      socket.write(data)
      expect(await received).toEqual(data)
      socket.destroy()
    } finally {
      if (bridge) await bridge.close()
      await new Promise((resolve) => target.close(resolve))
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('rejects unsafe Docker bridge arguments', async () => {
    await expect(
      dockerBridge('host', 'container;id', '5432', 'control', 'socket'),
    ).rejects.toThrow('Invalid Docker container name')
    await expect(
      dockerBridge('host', 'container', '5432;id', 'control', 'socket'),
    ).rejects.toThrow('Invalid PostgreSQL port')
  })

  it('resolves an explicitly selected copied directory', () => {
    expect(resolveLegacyDirectory('~/copied cookbook', '/home/user')).toBe(
      '/home/user/copied cookbook',
    )
    expect(resolveLegacyDirectory('/copy/cookbook', '/home/user')).toBe(
      '/copy/cookbook',
    )
    expect(() => resolveLegacyDirectory(' ', '/home/user')).toThrow(
      'Legacy data directory is required',
    )
  })

  it('backs up the complete selected directory without changing the source', async () => {
    const home = await mkdtemp(join(tmpdir(), 'cookbook-backup-test-'))
    try {
      const source = join(home, 'copied cookbook')
      await mkdir(source)
      for (const name of [
        'recipes',
        'images',
        'categories',
        'measures',
        'other',
      ]) {
        await writeFile(join(source, `${name}.db`), `${name}\n`)
      }
      const backup = await backupLegacyDirectory(source, home)
      expect(await readFile(join(backup, 'other.db'), 'utf8')).toBe('other\n')
      expect(await readFile(join(source, 'recipes.db'), 'utf8')).toBe(
        'recipes\n',
      )
      await expect(backupLegacyDirectory(source, source)).rejects.toThrow(
        'Backup directory cannot be inside',
      )
    } finally {
      await rm(home, { recursive: true, force: true })
    }
  })

  it('rejects incomplete or symlinked copies without leaving a partial backup', async () => {
    const home = await mkdtemp(join(tmpdir(), 'cookbook-backup-test-'))
    try {
      const source = join(home, 'copy')
      await mkdir(source)
      await expect(backupLegacyDirectory(source, home)).rejects.toThrow()
      for (const name of ['recipes', 'images', 'categories', 'measures']) {
        await writeFile(join(source, `${name}.db`), '')
      }
      await symlink(join(source, 'recipes.db'), join(source, 'link'))
      await expect(backupLegacyDirectory(source, home)).rejects.toThrow(
        'symbolic link',
      )
      expect(await readdir(home)).toEqual(['copy'])
    } finally {
      await rm(home, { recursive: true, force: true })
    }
  })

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
      it.skipIf(!process.env.MIGRATION_TEST_DOCKER_CONTAINER)(
        'connects to PostgreSQL through docker exec and the relay',
        async () => {
          const dir = await mkdtemp(join(tmpdir(), 'cookbook-docker-test-'))
          const container = process.env.MIGRATION_TEST_DOCKER_CONTAINER
          const bridge = await dockerBridge(
            'example.test',
            container,
            '5432',
            join(dir, 'ssh.sock'),
            join(dir, 'db.sock'),
            (_command, args, options) =>
              spawn('/bin/sh', ['-c', args.slice(4).join(' ')], options),
          )
          const client = new pg.Client({
            connectionString: process.env.MIGRATION_TEST_DATABASE_URL,
            stream: bridge.stream,
            connectionTimeoutMillis: 5000,
          })
          try {
            await client.connect()
            expect((await client.query('SELECT 1 AS value')).rows).toEqual([
              { value: 1 },
            ])
            const bytes = Buffer.alloc(1024 * 1024, 0xa5)
            expect(
              (
                await client.query('SELECT octet_length($1::bytea) AS length', [
                  bytes,
                ])
              ).rows[0].length,
            ).toBe(bytes.length)
            expect(
              (await client.query("SELECT repeat('x', 1048576) AS value"))
                .rows[0].value.length,
            ).toBe(bytes.length)
          } finally {
            try {
              await client.end()
            } finally {
              await bridge.close()
              await rm(dir, { recursive: true, force: true })
            }
          }
        },
      )

      it('connects to PostgreSQL through the Docker relay', async () => {
        const dir = await mkdtemp(join(tmpdir(), 'cookbook-pg-bridge-test-'))
        const url = new URL(process.env.MIGRATION_TEST_DATABASE_URL)
        const bridge = await dockerBridge(
          'example.test',
          'database.1.task',
          url.port || '5432',
          join(dir, 'ssh.sock'),
          join(dir, 'db.sock'),
          (_command, _args, options) =>
            startLocalRelay(url.port || '5432', options),
        )
        const client = new pg.Client({
          connectionString: process.env.MIGRATION_TEST_DATABASE_URL,
          stream: bridge.stream,
          connectionTimeoutMillis: 5000,
        })
        try {
          await client.connect()
          expect((await client.query('SELECT 1 AS value')).rows).toEqual([
            { value: 1 },
          ])
        } finally {
          try {
            await client.end()
          } finally {
            await bridge.close()
            await rm(dir, { recursive: true, force: true })
          }
        }
      })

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
          const { recipes: batch } = await prepareImport(input, 'account')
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
    const {
      recipes: [result],
    } = await prepareImport(input, 'account')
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

  it('maps known legacy aliases and detects the actual image format', async () => {
    const input = records()
    input.categories = [{ _id: '7', name: 'Torten', parent: '0' }]
    input.recipes[0].category = '7'
    input.recipes[0].ingredients[0].measure = ''
    const png = await sharp({
      create: { width: 1, height: 1, channels: 3, background: '#fff' },
    })
      .png()
      .toBuffer()
    input.images.push({
      _id: 'image',
      recipe: 'old-id',
      image: `data:image/jpeg;base64,${png.toString('base64')}`,
    })
    const { recipes, report } = await prepareImport(input, 'account')
    expect(recipes[0].recipe.category).toBe('7')
    expect(recipes[0].recipe.ingredients[0].unit).toBeNull()
    expect(recipes[0].image).toEqual({ data: png, contentType: 'image/png' })
    expect(report).toEqual({
      categoryAliases: 1,
      emptyUnits: 1,
      correctedImageTypes: 1,
      compressedImages: 0,
    })
    input.categories[0].parent = '10'
    await expect(prepareImport(input, 'account')).rejects.toThrow(
      'Legacy validation failed',
    )
  })

  it('compresses only images above the exact size limit without changing pixels', async () => {
    const png = await sharp({
      create: {
        width: 2,
        height: 2,
        channels: 4,
        background: { r: 51, g: 102, b: 153, alpha: 0 },
      },
    })
      .png()
      .toBuffer()
    const input = records()
    const image = { _id: 'image', recipe: 'old-id', image: '' }
    input.images.push(image)
    const atLimit = Buffer.concat([
      png,
      Buffer.alloc(maxRecipeImageBytes - png.length),
    ])
    image.image = `data:image/png;base64,${atLimit.toString('base64')}`
    const exact = await prepareImport(input, 'account')
    expect(exact.recipes[0].image.data.length).toBe(maxRecipeImageBytes)
    expect(exact.report.compressedImages).toBe(0)

    const oversized = Buffer.concat([atLimit, Buffer.alloc(1)])
    image.image = `data:image/png;base64,${oversized.toString('base64')}`
    const result = await prepareImport(input, 'account')
    expect(result.report.compressedImages).toBe(1)
    expect(result.recipes[0].image.contentType).toBe('image/webp')
    expect(result.recipes[0].image.data.length).toBeLessThanOrEqual(
      maxRecipeImageBytes,
    )
    expect(
      await sharp(result.recipes[0].image.data).ensureAlpha().raw().toBuffer(),
    ).toEqual(await sharp(png).ensureAlpha().raw().toBuffer())
  })

  it('rejects images that cannot fit using lossless compression', async () => {
    const width = 2048
    const height = 1792
    const png = await sharp(randomBytes(width * height * 3), {
      raw: { width, height, channels: 3 },
    })
      .png()
      .toBuffer()
    expect(png.length).toBeGreaterThan(maxRecipeImageBytes)
    const input = records()
    input.images.push({
      _id: 'image',
      recipe: 'old-id',
      image: `data:image/png;base64,${png.toString('base64')}`,
    })
    try {
      await prepareImport(input, 'account')
      expect.fail('Expected validation failure')
    } catch (error) {
      expect(error).toBeInstanceOf(AggregateError)
      expect(error.errors.join('\n')).toContain(
        'Lossless image compression does not meet the size limit',
      )
    }
  }, 30000)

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
