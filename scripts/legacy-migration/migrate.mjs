import { spawn, spawnSync } from 'node:child_process'
import { cp, lstat, mkdtemp, realpath, rm } from 'node:fs/promises'
import { createServer, connect, Socket } from 'node:net'
import { homedir, tmpdir } from 'node:os'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import pg from 'pg'
import { prepareImport, readDatabase } from './core.mjs'

let databasePassword

const legacyDatabaseNames = ['recipes', 'images', 'categories', 'measures']

export function resolveLegacyDirectory(input, home) {
  if (!input.trim()) throw new Error('Legacy data directory is required')
  const path =
    input === '~' || input.startsWith('~/') ? join(home, input.slice(2)) : input
  return resolve(path)
}

export async function backupLegacyDirectory(source, backupParent) {
  if (!(await lstat(source)).isDirectory()) {
    throw new Error('Legacy data path must be a directory, not a symbolic link')
  }
  for (const name of legacyDatabaseNames) {
    const file = join(source, `${name}.db`)
    if (!(await lstat(file)).isFile()) {
      throw new Error(`Legacy data file must be a regular file: ${file}`)
    }
  }
  const canonicalSource = await realpath(source)
  const canonicalParent = await realpath(backupParent)
  const parentRelative = relative(canonicalSource, canonicalParent)
  if (
    !parentRelative ||
    (parentRelative !== '..' &&
      !parentRelative.startsWith(`..${sep}`) &&
      !isAbsolute(parentRelative))
  ) {
    throw new Error(
      'Backup directory cannot be inside the legacy data directory',
    )
  }
  const backup = await mkdtemp(join(canonicalParent, '.cookbook-backup-'))
  try {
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
  } catch (error) {
    await rm(backup, { recursive: true, force: true })
    throw error
  }
  return backup
}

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

async function sshMaster(host, socketPath, forward) {
  const args = [
    '-N',
    '-T',
    '-M',
    '-S',
    socketPath,
    '-o',
    'ExitOnForwardFailure=yes',
  ]
  if (forward) args.push('-L', forward)
  args.push(host)
  const child = spawn('ssh', args, { stdio: 'inherit' })
  let failure
  child.once('error', (error) => {
    failure = error
  })
  child.once('exit', (code) => {
    failure = new Error(`SSH tunnel exited (${code})`)
  })
  try {
    for (let attempt = 0; attempt < 1200; attempt++) {
      if (failure) throw failure
      const masterReady =
        spawnSync('ssh', ['-S', socketPath, '-O', 'check', host], {
          stdio: 'ignore',
        }).status === 0
      if (masterReady) return child
      await delay(100)
    }
    throw new Error('SSH connection did not start')
  } catch (error) {
    child.kill()
    throw error
  }
}

async function tunnel(host, dbHost, dbPort, socketPath) {
  const port = await getPort()
  const child = await sshMaster(
    host,
    socketPath,
    `127.0.0.1:${port}:${dbHost}:${dbPort}`,
  )
  for (let attempt = 0; attempt < 1200; attempt++) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error('SSH tunnel exited before it was ready')
    }
    const ready = await new Promise((resolve) => {
      const socket = connect(port, '127.0.0.1')
      socket.once('connect', () => {
        socket.destroy()
        resolve(true)
      })
      socket.once('error', () => resolve(false))
    })
    if (ready) return { child, port }
    await delay(100)
  }
  if (child.exitCode === null && child.signalCode === null) {
    child.kill()
  }
  throw new Error('SSH tunnel is not listening')
}

export async function dockerBridge(
  host,
  container,
  dbPort,
  controlPath,
  socketPath,
  start = spawn,
) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(container)) {
    throw new Error('Invalid Docker container name')
  }
  if (!/^\d+$/.test(dbPort) || Number(dbPort) < 1 || Number(dbPort) > 65535) {
    throw new Error('Invalid PostgreSQL port')
  }
  const sockets = new Set()
  const server = createServer((socket) => {
    sockets.add(socket)
    const child = start(
      'ssh',
      [
        '-S',
        controlPath,
        '-T',
        host,
        'docker',
        'exec',
        '-i',
        container,
        'bash',
        '-c',
        `'command -v dd >/dev/null || { echo "dd is required in the database container" >&2; exit 1; }; exec 3<>/dev/tcp/127.0.0.1/${dbPort} || exit 1; dd bs=8192 status=none <&3 & reader=$!; trap "kill $reader 2>/dev/null || :; wait $reader 2>/dev/null || :" EXIT; trap "exit 1" HUP INT TERM; dd bs=8192 status=none >&3'`,
      ],
      { stdio: ['pipe', 'pipe', 'inherit'] },
    )
    const fail = (error) => socket.destroy(error)
    child.once('error', fail)
    child.stdin.once('error', fail)
    child.stdout.once('error', fail)
    child.once('close', (code) => {
      if (code !== 0 && !socket.destroyed) {
        socket.destroy(new Error(`Docker SSH bridge exited (${code})`))
      }
    })
    socket.on('error', (error) => {
      console.error(`Docker SSH bridge: ${error.message}`)
    })
    socket.once('close', () => {
      sockets.delete(socket)
      child.stdin.end()
      if (child.exitCode === null && child.signalCode === null) {
        const timer = setTimeout(() => child.kill(), 2000)
        timer.unref()
        child.once('close', () => clearTimeout(timer))
      }
    })
    socket.pipe(child.stdin)
    child.stdout.pipe(socket)
  })
  await new Promise((resolve, reject) => {
    const onError = (error) => reject(error)
    server.once('error', onError)
    server.listen(socketPath, () => {
      server.off('error', onError)
      resolve()
    })
  })
  server.on('error', (error) =>
    console.error(`Docker SSH bridge: ${error.message}`),
  )
  return {
    stream: () =>
      new (class extends Socket {
        connect() {
          return super.connect(socketPath)
        }
      })(),
    close: async () => {
      for (const socket of sockets) socket.destroy()
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      )
    },
  }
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
  const source = resolveLegacyDirectory(
    await question('Path to copied legacy data directory: '),
    homedir(),
  )
  console.log(`Source: ${source}`)
  console.log(
    'Use a complete copy made while the legacy application was closed.',
  )
  if ((await question('Copy is complete? Type YES: ')) !== 'YES') return
  const backup = await backupLegacyDirectory(source, homedir())
  console.log(`Backup: ${backup}`)
  const temporary = await mkdtemp(join(tmpdir(), 'cookbook-migration-'))
  let ssh
  let client
  let bridge
  try {
    const records = {}
    for (const name of legacyDatabaseNames) {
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
    const mode =
      (await question('Connection: SSH forwarding [1], Docker exec [2]: ')) ||
      '1'
    if (!['1', '2'].includes(mode)) throw new Error('Invalid connection method')
    const docker = mode === '2'
    const container = docker ? await question('Docker container name: ') : null
    let dbHost = docker
      ? 'localhost'
      : await question('Private PostgreSQL hostname (from SSH host): ')
    const dbPort = (await question('PostgreSQL port [5432]: ')) || '5432'
    if (
      !/^(?:[A-Za-z0-9_][A-Za-z0-9._-]*@)?[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(
        sshHost,
      ) ||
      (docker && !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(container)) ||
      !/^[A-Za-z0-9._-]+$/.test(dbHost) ||
      !/^\d+$/.test(dbPort) ||
      Number(dbPort) < 1 ||
      Number(dbPort) > 65535
    ) {
      throw new Error('Invalid SSH host, database hostname, or port')
    }
    const database = await question('PostgreSQL database: ')
    const user = await question('PostgreSQL user: ')
    if (docker)
      console.log('Docker connections use SSH and container loopback.')
    const ssl = await question(
      docker
        ? 'Verify PostgreSQL TLS certificate? [y/N]: '
        : 'Verify PostgreSQL TLS certificate? [Y/n]: ',
    )
    if (
      !email ||
      !database ||
      !user ||
      !['', 'n', 'N', 'y', 'Y'].includes(ssl)
    ) {
      throw new Error('Invalid connection or account details')
    }
    const useTls = docker
      ? ssl.toLowerCase() === 'y'
      : ssl.toLowerCase() !== 'n'
    if (docker && useTls) {
      dbHost = await question('PostgreSQL TLS certificate hostname: ')
      if (!/^[A-Za-z0-9._-]+$/.test(dbHost)) {
        throw new Error('Invalid PostgreSQL TLS certificate hostname')
      }
    }
    databasePassword = await passwordPrompt('PostgreSQL password: ')
    console.log('Opening SSH tunnel; authenticate with SSH if prompted.')
    const controlPath = join(temporary, 'ssh.sock')
    let port
    if (docker) {
      ssh = await sshMaster(sshHost, controlPath)
      bridge = await dockerBridge(
        sshHost,
        container,
        dbPort,
        controlPath,
        join(temporary, 'db.sock'),
      )
    } else {
      const connection = await tunnel(sshHost, dbHost, dbPort, controlPath)
      ssh = connection.child
      port = connection.port
    }
    client = new pg.Client({
      host: docker ? dbHost : '127.0.0.1',
      port,
      stream: bridge?.stream,
      database,
      user,
      password: databasePassword,
      ssl: useTls ? { servername: dbHost, rejectUnauthorized: true } : false,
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
    const { recipes, report } = await prepareImport(records, target.id)
    const existing = await existingRecipes(client, target.id, recipes)
    console.log(
      `Normalization: ${report.categoryAliases} category aliases, ${report.emptyUnits} empty units, ${report.correctedImageTypes} corrected image types, ${report.compressedImages} losslessly compressed images.`,
    )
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
      try {
        if (bridge) await bridge.close()
      } finally {
        if (ssh) ssh.kill()
        await rm(temporary, { recursive: true, force: true })
      }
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
