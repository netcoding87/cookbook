import { spawn, spawnSync } from 'node:child_process'
import { cp, lstat, mkdtemp, mkdir, rm } from 'node:fs/promises'
import { createServer, connect } from 'node:net'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import pg from 'pg'
import { prepareImport, readDatabase } from './core.mjs'

let databasePassword

async function question(prompt) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return (await rl.question(prompt)).trim()
  } finally {
    rl.close()
  }
}

async function passwordPrompt(prompt) {
  if (!process.stdin.isTTY)
    throw new Error('An interactive terminal is required')
  process.stdout.write(prompt)
  process.stdin.setRawMode(true)
  process.stdin.resume()
  process.stdin.setEncoding('utf8')
  try {
    return await new Promise((resolve, reject) => {
      let value = ''
      function onData(chunk) {
        for (const character of chunk) {
          if (character === '\u0003') {
            cleanup()
            reject(new Error('Cancelled'))
            return
          }
          if (character === '\r' || character === '\n') {
            cleanup()
            resolve(value)
            return
          }
          if (character === '\u007f' || character === '\b') {
            value = Array.from(value).slice(0, -1).join('')
          } else if (character >= ' ') {
            value += character
          }
        }
      }
      function onEnd() {
        cleanup()
        reject(new Error('Terminal closed'))
      }
      function cleanup() {
        process.stdin.off('data', onData)
        process.stdin.off('end', onEnd)
      }
      process.stdin.on('data', onData)
      process.stdin.once('end', onEnd)
    })
  } finally {
    process.stdin.setRawMode(false)
    process.stdin.pause()
    process.stdout.write('\n')
  }
}

async function getPort() {
  const server = createServer()
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const port = server.address().port
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  )
  return port
}

async function tunnel(host, dbHost, dbPort, socketPath) {
  const port = await getPort()
  const child = spawn(
    'ssh',
    [
      '-N',
      '-T',
      '-M',
      '-S',
      socketPath,
      '-o',
      'ExitOnForwardFailure=yes',
      '-L',
      `127.0.0.1:${port}:${dbHost}:${dbPort}`,
      host,
    ],
    { stdio: 'inherit' },
  )
  let failure
  child.once('error', (error) => {
    failure = error
  })
  child.once('exit', (code) => {
    failure = new Error(`SSH tunnel exited (${code})`)
  })
  for (let attempt = 0; attempt < 1200; attempt++) {
    if (failure) throw failure
    const masterReady =
      spawnSync('ssh', ['-S', socketPath, '-O', 'check', host], {
        stdio: 'ignore',
      }).status === 0
    const ready =
      masterReady &&
      (await new Promise((resolve) => {
        const socket = connect(port, '127.0.0.1')
        socket.once('connect', () => {
          socket.destroy()
          resolve(true)
        })
        socket.once('error', () => resolve(false))
      }))
    if (ready) return { child, port }
    await delay(100)
  }
  child.kill()
  throw new Error('SSH tunnel did not start')
}

export async function existingRecipes(client, userId, recipes) {
  const ids = recipes.map(({ recipe }) => recipe.id)
  const result = await client.query(
    'SELECT id, user_id, revision FROM recipes WHERE id = ANY($1::uuid[])',
    [ids],
  )
  if (result.rows.some((row) => row.user_id !== userId)) {
    throw new Error('A migration ID belongs to another account')
  }
  return result.rows.map((row) => `${row.id}:${row.revision}`).sort()
}

export async function writeRecipes(client, userId, email, recipes, expected) {
  await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE')
  try {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      `cookbook-legacy:${userId}`,
    ])
    const target = await client.query(
      'SELECT id FROM "user" WHERE id = $1 AND email = $2 AND email_verified = true FOR UPDATE',
      [userId, email],
    )
    if (target.rowCount !== 1)
      throw new Error('Target account or verification changed')
    const actual = await existingRecipes(client, userId, recipes)
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(
        'Target recipes changed after confirmation; rerun the migration',
      )
    }
    for (const { recipe, image } of recipes) {
      const result = await client.query(
        `INSERT INTO recipes
          (id, user_id, name, subtitle, tags, category, rating, difficulty,
           servings, preparation_time, cooking_time, rest_time, ingredients,
           preparations, source, has_image)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name, subtitle = EXCLUDED.subtitle, tags = EXCLUDED.tags,
           category = EXCLUDED.category, rating = EXCLUDED.rating,
           difficulty = EXCLUDED.difficulty, servings = EXCLUDED.servings,
           preparation_time = EXCLUDED.preparation_time, cooking_time = EXCLUDED.cooking_time,
           rest_time = EXCLUDED.rest_time, ingredients = EXCLUDED.ingredients,
           preparations = EXCLUDED.preparations, source = EXCLUDED.source,
           has_image = EXCLUDED.has_image, revision = recipes.revision + 1
         WHERE recipes.user_id = EXCLUDED.user_id`,
        [
          recipe.id,
          userId,
          recipe.name,
          recipe.subtitle,
          JSON.stringify(recipe.tags),
          recipe.category,
          recipe.rating,
          recipe.difficulty,
          recipe.servings,
          recipe.preparationTime,
          recipe.cookingTime,
          recipe.restTime,
          JSON.stringify(recipe.ingredients),
          recipe.preparations,
          recipe.source,
          Boolean(image),
        ],
      )
      if (result.rowCount !== 1) throw new Error('Recipe ownership conflict')
      await client.query('DELETE FROM recipe_image WHERE recipe_id = $1', [
        recipe.id,
      ])
      if (image) {
        await client.query(
          'INSERT INTO recipe_image (recipe_id, data, content_type) VALUES ($1, $2, $3)',
          [recipe.id, image.data, image.contentType],
        )
      }
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  }
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Run this script in an interactive terminal')
  }
  console.log('Close the legacy application before creating a backup.')
  if ((await question('Application closed? Type YES: ')) !== 'YES') return
  const source = join(homedir(), '.cookbook')
  const backup = join(homedir(), `.cookbook-backup-${Date.now()}`)
  await mkdir(backup, { mode: 0o700 })
  await cp(source, backup, {
    recursive: true,
    force: false,
    errorOnExist: true,
    filter: async (path) => {
      if ((await lstat(path)).isSymbolicLink()) {
        throw new Error('Legacy backup contains a symbolic link; aborting')
      }
      return true
    },
  })
  console.log(`Backup: ${backup}`)
  const temporary = await mkdtemp(join(tmpdir(), 'cookbook-migration-'))
  let ssh
  let client
  try {
    const names = ['recipes', 'images', 'categories', 'measures']
    const records = {}
    for (const name of names) {
      const file = `${name}.db`
      await cp(join(backup, file), join(temporary, file), {
        force: false,
        errorOnExist: true,
      })
      records[name] = await readDatabase(join(temporary, file))
    }
    console.log(
      `Legacy records: ${records.recipes.length} recipes, ${records.images.length} images, ${records.categories.length} categories, ${records.measures.length} units`,
    )
    const email = await question('Verified account email: ')
    const sshHost = await question('SSH host (user@hostname): ')
    const dbHost = await question(
      'Private PostgreSQL hostname (from SSH host): ',
    )
    const dbPort = (await question('PostgreSQL port [5432]: ')) || '5432'
    if (
      !/^(?:[A-Za-z0-9_][A-Za-z0-9._-]*@)?[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(
        sshHost,
      ) ||
      !/^[A-Za-z0-9._-]+$/.test(dbHost) ||
      !/^\d+$/.test(dbPort) ||
      Number(dbPort) < 1 ||
      Number(dbPort) > 65535
    ) {
      throw new Error('Invalid SSH host, database hostname, or port')
    }
    const database = await question('PostgreSQL database: ')
    const user = await question('PostgreSQL user: ')
    const ssl = await question('Verify PostgreSQL TLS certificate? [Y/n]: ')
    if (
      !email ||
      !database ||
      !user ||
      !['', 'n', 'N', 'y', 'Y'].includes(ssl)
    ) {
      throw new Error('Invalid connection or account details')
    }
    databasePassword = await passwordPrompt('PostgreSQL password: ')
    console.log('Opening SSH tunnel; authenticate with SSH if prompted.')
    const connection = await tunnel(
      sshHost,
      dbHost,
      dbPort,
      join(temporary, 'ssh.sock'),
    )
    ssh = connection.child
    client = new pg.Client({
      host: '127.0.0.1',
      port: connection.port,
      database,
      user,
      password: databasePassword,
      ssl:
        ssl.toLowerCase() !== 'n'
          ? { servername: dbHost, rejectUnauthorized: true }
          : false,
      connectionTimeoutMillis: 10000,
    })
    await client.connect()
    const account = await client.query(
      'SELECT id, name, email FROM "user" WHERE email = $1 AND email_verified = true',
      [email],
    )
    if (account.rowCount !== 1) throw new Error('Verified account not found')
    const target = account.rows[0]
    console.log(`Target: ${target.name} <${target.email}> (${target.id})`)
    const recipes = await prepareImport(records, target.id)
    const existing = await existingRecipes(client, target.id, recipes)
    console.log(
      `Validated: ${recipes.length} recipes, ${records.images.length} images; ${existing.length} existing imports will be overwritten, including their images.`,
    )
    const action = await question(
      'Type IMPORT to write, or press Enter for dry run: ',
    )
    if (action !== 'IMPORT') {
      console.log('Dry run complete; nothing written.')
      return
    }
    await writeRecipes(client, target.id, target.email, recipes, existing)
    console.log(
      `Imported ${recipes.length} recipes and ${records.images.length} images.`,
    )
  } finally {
    try {
      if (client) await client.end()
    } finally {
      if (ssh) ssh.kill()
      await rm(temporary, { recursive: true, force: true })
    }
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main()
    .catch((error) => {
      const redact = (message) =>
        databasePassword
          ? String(message).replaceAll(databasePassword, '[REDACTED]')
          : String(message)
      if (error instanceof AggregateError) {
        console.error(redact(error.message))
        for (const issue of error.errors) console.error(`- ${redact(issue)}`)
      } else {
        console.error(redact(error.message))
      }
      process.exitCode = 1
    })
    .finally(() => {
      databasePassword = undefined
    })
}
