import { onTestFinished, vi } from 'vitest'

/**
 * Records the arguments of global `fetch` calls in the running test without
 * replacing `fetch`: MSW still answers every request. MSW intercepts Node
 * requests on the HTTP level, so client-only options such as `cache` never
 * reach its handlers; assert them on the recorded calls instead.
 */
export function recordFetchCalls() {
  const spy = vi.spyOn(globalThis, 'fetch')
  onTestFinished(() => spy.mockRestore())
  return (path: string) =>
    spy.mock.calls
      .filter(([input]) => {
        const url =
          input instanceof Request ? input.url : new URL(input, 'http://x').href
        return new URL(url).pathname === path
      })
      .map(([, init]) => init ?? {})
}
