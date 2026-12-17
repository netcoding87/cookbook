import { useEffect, useState } from 'react'
import {
  Box,
  Button,
  Flex,
  HStack,
  Heading,
  Separator,
  Spinner,
  Stack,
  Text,
} from '@chakra-ui/react'
import { z } from 'zod'
import { ErrorState } from '@/components/ErrorState'
import { Loading } from '@/components/Loading'

const CHANGELOG_BATCH_SIZE = 10

const buildVersionSchema = z.object({
  buildDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  commit: z.string().nullable(),
  version: z.string().min(1),
})

const runtimeInfoSchema = z.object({
  recognitionModel: z.string().min(1).nullable(),
})

const changelogSchema = z.array(
  z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    entries: z.array(
      z.object({
        sha: z.string().min(1),
        subject: z.string().min(1),
        type: z.enum(['feat', 'fix']),
      }),
    ),
  }),
)

function getVisibleChangelog(
  groups: z.infer<typeof changelogSchema>,
  limit: number,
) {
  const visibleGroups: typeof groups = []
  let remaining = limit

  for (const group of groups) {
    if (remaining === 0) break
    const entries = group.entries.slice(0, remaining)
    if (entries.length > 0) {
      visibleGroups.push({ ...group, entries })
      remaining -= entries.length
    }
  }

  return visibleGroups
}

const sbomLicenseSchema = z.union([
  z.object({ expression: z.string().min(1) }),
  z.object({
    license: z
      .object({
        id: z.string().min(1).optional(),
        name: z.string().min(1).optional(),
      })
      .refine(({ id, name }) => id || name),
  }),
])

const sbomSchema = z.object({
  bomFormat: z.literal('CycloneDX'),
  components: z.array(
    z.object({
      licenses: z.array(sbomLicenseSchema).optional(),
      name: z.string().min(1),
      version: z.string().min(1),
    }),
  ),
})

type AboutData = {
  changelog: z.infer<typeof changelogSchema>
  runtime: z.infer<typeof runtimeInfoSchema>
  version: z.infer<typeof buildVersionSchema>
}

type InventoryState =
  | { status: 'idle' | 'loading' | 'error' }
  | {
      components: z.infer<typeof sbomSchema>['components']
      status: 'loaded'
    }

type AboutDataState =
  | { status: 'loading' }
  | { status: 'error' }
  | { data: AboutData; status: 'loaded' }

async function loadAboutData(): Promise<AboutData> {
  const [versionResponse, changelogResponse, runtimeResponse] =
    await Promise.all([
      fetch('/about/version.json'),
      fetch('/about/changelog.json'),
      fetch('/api/about', { cache: 'no-store' }),
    ])
  if (!versionResponse.ok || !changelogResponse.ok || !runtimeResponse.ok) {
    throw new Error('About page data request failed')
  }

  const [versionJson, changelogJson, runtimeJson]: [unknown, unknown, unknown] =
    await Promise.all([
      versionResponse.json(),
      changelogResponse.json(),
      runtimeResponse.json(),
    ])
  const version = buildVersionSchema.safeParse(versionJson)
  const changelog = changelogSchema.safeParse(changelogJson)
  const runtime = runtimeInfoSchema.safeParse(runtimeJson)
  if (!version.success || !changelog.success || !runtime.success) {
    throw new Error('About page data is invalid')
  }

  return {
    changelog: changelog.data,
    runtime: runtime.data,
    version: version.data,
  }
}

async function loadInventory() {
  const response = await fetch('/about/sbom.json')
  if (!response.ok) {
    throw new Error('Software inventory request failed')
  }

  const json: unknown = await response.json()
  const inventory = sbomSchema.safeParse(json)
  if (!inventory.success) {
    throw new Error('Software inventory data is invalid')
  }

  return inventory.data.components
}

export function AboutPage() {
  const [state, setState] = useState<AboutDataState>({ status: 'loading' })
  const [inventoryState, setInventoryState] = useState<InventoryState>({
    status: 'idle',
  })
  const [inventoryExpanded, setInventoryExpanded] = useState(false)
  const [visibleChangelogCount, setVisibleChangelogCount] =
    useState(CHANGELOG_BATCH_SIZE)
  const [loadAttempt, setLoadAttempt] = useState(0)

  async function requestInventory() {
    setInventoryState({ status: 'loading' })
    try {
      const components = await loadInventory()
      setInventoryState({ components, status: 'loaded' })
    } catch (error) {
      console.error('Cookbook software inventory could not be loaded:', error)
      setInventoryState({ status: 'error' })
    }
  }

  function toggleInventory() {
    const expanded = !inventoryExpanded
    setInventoryExpanded(expanded)
    if (expanded && inventoryState.status === 'idle') {
      void requestInventory()
    }
  }

  const totalChangelogEntries =
    state.status === 'loaded'
      ? state.data.changelog.reduce(
          (total, group) => total + group.entries.length,
          0,
        )
      : 0
  const visibleChangelog =
    state.status === 'loaded'
      ? getVisibleChangelog(state.data.changelog, visibleChangelogCount)
      : []

  useEffect(() => {
    let active = true
    setState({ status: 'loading' })
    void loadAboutData().then(
      (data) => {
        if (active) setState({ data, status: 'loaded' })
      },
      (error: unknown) => {
        console.error('Cookbook About page data could not be loaded:', error)
        if (active) setState({ status: 'error' })
      },
    )

    return () => {
      active = false
    }
  }, [loadAttempt])

  return (
    <Stack gap={8}>
      {state.status === 'loading' && (
        <Loading label="Transparenzdaten werden geladen …" />
      )}
      {state.status === 'error' && (
        <ErrorState
          action={
            <Button onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
              Erneut versuchen
            </Button>
          }
          category="unexpected"
          description="Version und Änderungen konnten nicht geladen werden."
          title="Die Transparenzdaten sind nicht verfügbar."
        />
      )}
      {state.status === 'loaded' && (
        <>
          <Stack as="section" gap={4}>
            <Heading as="h2" size="lg">
              Version
            </Heading>
            <Flex align="baseline" gap={2}>
              <Text as="strong">Build</Text>
              <Text>{state.data.version.version}</Text>
            </Flex>
            {state.data.version.buildDate && (
              <Flex align="baseline" gap={2}>
                <Text as="strong">Datum</Text>
                <Text>{state.data.version.buildDate}</Text>
              </Flex>
            )}
            {state.data.version.commit && (
              <Flex align="baseline" gap={2}>
                <Text as="strong">Commit</Text>
                <Text>{state.data.version.commit}</Text>
              </Flex>
            )}
            {state.data.runtime.recognitionModel && (
              <Flex align="baseline" gap={2}>
                <Text as="strong">Fotoerkennung</Text>
                <Text>{state.data.runtime.recognitionModel}</Text>
              </Flex>
            )}
          </Stack>
          <Stack gap={5}>
            <Stack as="section" gap={4}>
              <Heading as="h2" size="lg">
                Änderungen
              </Heading>
              <Text color="fg.muted" fontSize="sm">
                Diese Liste zeigt alle als Funktionserweiterung oder
                Fehlerbehebung markierten Commits aus der bisherigen Entwicklung
                – nicht nur Änderungen seit dem letzten Deployment. Einzelne
                Einträge können daher bereits in früheren Deployments enthalten
                sein.
              </Text>
              {totalChangelogEntries === 0 ? (
                <Text>Keine Änderungen vorhanden.</Text>
              ) : (
                <>
                  {visibleChangelog.map((group) => (
                    <Box as="section" key={group.date}>
                      <Heading as="h3" fontSize="sm" mb={3}>
                        {group.date}
                      </Heading>
                      <Stack as="ul" gap={2} pl={5}>
                        {group.entries.map((entry) => (
                          <Text
                            as="li"
                            color="fg.muted"
                            fontSize="sm"
                            key={entry.sha}
                          >
                            {entry.subject}
                          </Text>
                        ))}
                      </Stack>
                    </Box>
                  ))}
                  {visibleChangelogCount < totalChangelogEntries && (
                    <Button
                      alignSelf="start"
                      onClick={() =>
                        setVisibleChangelogCount(
                          (count) => count + CHANGELOG_BATCH_SIZE,
                        )
                      }
                      variant="ghost"
                    >
                      Ältere Änderungen anzeigen
                    </Button>
                  )}
                </>
              )}
            </Stack>
            <Separator mb={4} />
          </Stack>
          <Stack as="section" gap={4}>
            <Heading as="h2" size="lg">
              Software Bill of Materials
            </Heading>
            <Text color="fg.muted" fontSize="sm">
              Das Inventar umfasst alle im Lockfile erfassten direkten und
              transitiven Pakete dieses Builds, einschließlich ihrer Versionen
              und – sofern verfügbar – Lizenzangaben. Es wird bei jedem Build
              automatisch erzeugt.
            </Text>
            <Button
              alignSelf="start"
              aria-controls="software-inventory"
              aria-expanded={inventoryExpanded}
              onClick={toggleInventory}
              variant="outline"
            >
              {inventoryExpanded
                ? 'Abhängigkeiten ausblenden'
                : 'Abhängigkeiten anzeigen'}
            </Button>
            {inventoryExpanded && (
              <Stack gap={4} id="software-inventory">
                {inventoryState.status === 'loading' && (
                  <HStack gap={2} role="status">
                    <Spinner aria-hidden="true" size="sm" />
                    <Text>Abhängigkeiten werden geladen …</Text>
                  </HStack>
                )}
                {inventoryState.status === 'error' && (
                  <ErrorState
                    action={
                      <Button onClick={() => void requestInventory()} size="sm">
                        Erneut versuchen
                      </Button>
                    }
                    category="unexpected"
                    description="Die Abhängigkeitsliste konnte nicht geladen werden."
                    headingAs="h3"
                    title="Die Abhängigkeitsliste ist nicht verfügbar."
                    variant="section"
                  />
                )}
                {inventoryState.status === 'loaded' &&
                  (inventoryState.components.length === 0 ? (
                    <Text>Keine Abhängigkeiten gefunden.</Text>
                  ) : (
                    <>
                      <Text>
                        {inventoryState.components.length} Komponenten
                      </Text>
                      <Stack as="ul" gap={2} pl={5}>
                        {inventoryState.components.map((component, index) => {
                          const licenses =
                            component.licenses?.flatMap((entry) =>
                              'expression' in entry
                                ? [entry.expression]
                                : [entry.license.id, entry.license.name].filter(
                                    (value): value is string => Boolean(value),
                                  ),
                            ) ?? []

                          return (
                            <Box
                              as="li"
                              key={`${component.name}@${component.version}:${index}`}
                            >
                              <Text as="span" fontWeight="semibold">
                                {component.name}@{component.version}
                              </Text>
                              <Text as="span" color="fg.muted">
                                {' '}
                                —{' '}
                                {licenses.length > 0
                                  ? licenses.join(', ')
                                  : 'Lizenz nicht verfügbar'}
                              </Text>
                            </Box>
                          )
                        })}
                      </Stack>
                    </>
                  ))}
              </Stack>
            )}
          </Stack>
        </>
      )}
    </Stack>
  )
}
