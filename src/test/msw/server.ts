import { setupServer } from 'msw/node'
import { handlers } from './handlers'

/**
 * Answers every HTTP request of unit and component tests. Tests override
 * the default happy-path handlers per case with `server.use(...)`.
 */
export const server = setupServer(...handlers)

// MSW tees every mocked response to pass a copy to its lifecycle events. A
// tee'd stream resolves `cancel()` only after both branches are cancelled,
// so code under test that stops reading a body early (for example at a size
// limit) would wait forever. Nothing reads the event copy; cancel it.
server.events.on('response:mocked', ({ response }) => {
  void response.body?.cancel()
})

const unhandled: Array<string> = []

/**
 * Records a request no handler answers. Throwing makes MSW answer it with a
 * 500 response, so it never reaches the network. The unit setup fails the
 * running test afterwards, even when the code under test handles the error
 * response.
 */
export function rejectUnhandledRequest(request: Request): never {
  const description = `${request.method} ${request.url}`
  unhandled.push(description)
  throw new Error(`Unhandled request in a unit test: ${description}`)
}

/** Returns and clears the unhandled requests recorded since the last call. */
export function takeUnhandledRequests() {
  return unhandled.splice(0)
}
