import '@testing-library/jest-dom/vitest'
import { afterAll, afterEach, beforeAll } from 'vitest'
import {
  rejectUnhandledRequest,
  server,
  takeUnhandledRequests,
} from './msw/server'

beforeAll(() => {
  server.listen({ onUnhandledRequest: rejectUnhandledRequest })
})

afterEach(() => {
  server.resetHandlers()
  const unhandled = takeUnhandledRequests()
  if (unhandled.length)
    throw new Error(
      `Requests without a mocked response: ${unhandled.join(', ')}`,
    )
})

afterAll(() => {
  server.close()
})
