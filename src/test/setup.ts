import '@testing-library/jest-dom/vitest'
import { afterAll, afterEach } from 'vitest'
import {
  rejectUnhandledRequest,
  server,
  takeUnhandledRequests,
} from './msw/server'

// Listen before the test file is imported: clients such as Better Auth keep
// the `fetch` they find at import time, which must already be intercepted.
server.listen({ onUnhandledRequest: rejectUnhandledRequest })

if (typeof window !== 'undefined') {
  // Chakra measures menus and popovers; jsdom has no ResizeObserver.
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  // The router restores the scroll position, which jsdom does not implement.
  window.scrollTo = () => {}
}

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
