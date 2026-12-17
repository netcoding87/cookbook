import type { TestProject } from 'vitest/node'
import { startTestStack } from '@/test/environment/stack'

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string
    electricUrl: string
  }
}

/** Starts one disposable PostgreSQL and ElectricSQL for the integration run. */
export default async function setup(project: TestProject) {
  const stack = await startTestStack({ electric: true })
  project.provide('databaseUrl', stack.databaseUrl)
  project.provide('electricUrl', stack.electricUrl ?? '')
  return () => stack.stop()
}
