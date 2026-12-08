import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export type ChangelogEntry = {
  sha: string
  subject: string
  type: 'feat' | 'fix'
}

export type ChangelogGroup = {
  date: string
  entries: Array<ChangelogEntry>
}

export type BuildVersion = {
  buildDate: string | null
  commit: string | null
  version: string
}

export function parseChangelog(gitLog: string): Array<ChangelogGroup> {
  const groups = new Map<string, Array<ChangelogEntry>>()

  for (const line of gitLog.split(/\r?\n/)) {
    const [date, sha, subject] = line.split('\t', 3)
    if (!date || !sha || !subject) continue

    const match = /^(feat|fix)(?:\([^)]+\))?!?:\s+.+$/.exec(subject)
    if (!match) continue

    const entries = groups.get(date) ?? []
    entries.push({
      sha,
      subject,
      type: match[1] as ChangelogEntry['type'],
    })
    groups.set(date, entries)
  }

  return [...groups]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([date, entries]) => ({ date, entries }))
}

export function createBuildVersion(
  buildDate: string | undefined,
  commitSha: string | undefined,
): BuildVersion {
  if (!buildDate && !commitSha) {
    return { buildDate: null, commit: null, version: 'dev' }
  }

  if (!buildDate || !commitSha) {
    throw new Error('BUILD_DATE and BUILD_SHA must be provided together')
  }

  const parsedDate = new Date(`${buildDate}T00:00:00.000Z`)
  if (
    Number.isNaN(parsedDate.valueOf()) ||
    parsedDate.toISOString().slice(0, 10) !== buildDate
  ) {
    throw new Error('BUILD_DATE must be a valid YYYY-MM-DD date')
  }

  if (!/^[\da-f]{7,40}$/i.test(commitSha)) {
    throw new Error('BUILD_SHA must be a hexadecimal Git commit identifier')
  }

  const commit = commitSha.slice(0, 7)
  return {
    buildDate,
    commit,
    version: `${buildDate} (${commit})`,
  }
}

export async function generateAboutAssets() {
  const outputDirectory = resolve('public/about')
  const changelogPath = resolve(outputDirectory, 'changelog.json')
  const versionPath = resolve(outputDirectory, 'version.json')

  await mkdir(outputDirectory, { recursive: true })

  if (existsSync(resolve('.git'))) {
    const gitLog = execFileSync('git', ['log', '--format=%cs%x09%h%x09%s'], {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    })
    await writeFile(
      changelogPath,
      `${JSON.stringify(parseChangelog(gitLog), null, 2)}\n`,
    )
  } else if (!existsSync(changelogPath)) {
    await writeFile(changelogPath, '[]\n')
  }

  const version = createBuildVersion(
    process.env.BUILD_DATE,
    process.env.BUILD_SHA ?? process.env.GITHUB_SHA,
  )
  await writeFile(versionPath, `${JSON.stringify(version, null, 2)}\n`)

  const sbom = execFileSync(
    'npm',
    [
      'sbom',
      '--sbom-format=cyclonedx',
      '--sbom-type=application',
      '--package-lock-only',
    ],
    {
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'development' },
      maxBuffer: 64 * 1024 * 1024,
    },
  )
  await writeFile(resolve(outputDirectory, 'sbom.json'), sbom)
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  await generateAboutAssets()
}
