import { Blob as NodeBlob, File as NodeFile } from 'node:buffer'
import { vi } from 'vitest'

/**
 * Replaces jsdom's `FormData`, `Blob` and `File` with Node's for one test.
 *
 * Node's `fetch`, which MSW intercepts, cannot send or parse jsdom's form
 * data. In a browser all three share one realm, as Node's do. Restore them
 * with `vi.unstubAllGlobals()`.
 */
export async function stubNodeFormData() {
  const form = await new Response(new URLSearchParams()).formData()
  vi.stubGlobal('FormData', form.constructor)
  vi.stubGlobal('Blob', NodeBlob)
  vi.stubGlobal('File', NodeFile)
}
