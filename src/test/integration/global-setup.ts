import { startTestStack } from '@/test/environment/stack'
import type { TestProject } from 'vitest/node'

declare module 'vitest' {
  export interface ProvidedContext {
    adminDatabaseUrl: string
    /** The database ElectricSQL replicates, shared by all files. */
    electricDatabaseUrl: string
    electricUrl: string
  }
}

/** Starts one disposable PostgreSQL and ElectricSQL for the integration run. */
export default async function setup(project: TestProject) {
  const stack = await startTestStack({ electric: true })
  project.provide('adminDatabaseUrl', stack.adminDatabaseUrl)
  project.provide('electricDatabaseUrl', stack.databaseUrl)
  project.provide('electricUrl', stack.electricUrl ?? '')
  return () => stack.stop()
}
