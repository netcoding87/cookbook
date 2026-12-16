import { z } from 'zod'
import { RecipeImportError } from './model'
import {
  recipeRecognitionPrompt,
  recipeRecognitionRequest,
} from './recognition-prompt'
import {
  recognizedRecipeJsonSchema,
  recognizedRecipeSchema,
} from './recognition-schema'
import type { RecognitionConfig } from './recognition-config.server'
import type { RecognizedRecipe } from './recognition-schema'

export const recognitionTimeoutMs = 60_000
export const maxRecognitionResponseBytes = 1024 * 1024
const maxOutputTokens = 4096

export type RecognitionImage = { contentType: string; data: Buffer }

type RecognitionOptions = {
  timeoutMs?: number
  maxResponseBytes?: number
  /** Aborts the call, for example when the client closed the request. */
  signal?: AbortSignal
}

const maxDiagnosticLength = 300
const maxErrorBodyBytes = 16 * 1024

const completionSchema = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullish(),
        message: z.object({
          content: z.union([
            z.string(),
            z.array(
              z.object({ type: z.string(), text: z.string().optional() }),
            ),
            z.null(),
          ]),
        }),
      }),
    )
    .min(1),
})

/**
 * Builds an OpenAI-compatible chat completions request body. The internal
 * API accepts several images so that multi-photo imports can reuse it.
 */
export function recognitionRequestBody(
  model: string,
  images: Array<RecognitionImage>,
) {
  return {
    model,
    temperature: 0,
    max_tokens: maxOutputTokens,
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'recipe',
        strict: true,
        schema: recognizedRecipeJsonSchema(),
      },
    },
    messages: [
      { role: 'system', content: recipeRecognitionPrompt },
      {
        role: 'user',
        content: [
          ...images.map((image) => ({
            type: 'image_url',
            image_url: {
              url: `data:${image.contentType};base64,${image.data.toString('base64')}`,
            },
          })),
          { type: 'text', text: recipeRecognitionRequest },
        ],
      },
    ],
  }
}

const providerErrorSchema = z.object({
  error: z.object({
    message: z.string().optional(),
    metadata: z
      .object({
        provider_name: z.string().optional(),
        raw: z.unknown().optional(),
      })
      .nullish(),
  }),
})

const upstreamErrorSchema = z.object({
  error: z.object({
    message: z.string().optional(),
    status: z.string().optional(),
  }),
})

/**
 * Describes the upstream provider's original error that OpenRouter passes on
 * in `metadata.raw`, preferring its `error.message` and status when the raw
 * value is a JSON error object.
 */
function upstreamError(raw: unknown): string | null {
  let value = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      return raw.trim() || null
    }
  }
  const parsed = upstreamErrorSchema.safeParse(value)
  if (parsed.success) {
    const { message, status } = parsed.data.error
    const text = [message, status ? `[${status}]` : null]
      .filter(Boolean)
      .join(' ')
    if (text) return text
  }
  if (value === undefined || value === null) return null
  return typeof value === 'string' ? value : JSON.stringify(value)
}

/** Shortens a diagnostic and removes anything that looks like a credential. */
export function diagnosticText(value: string, apiKey?: string | null) {
  let text = value.replace(/\s+/g, ' ').trim()
  if (apiKey) text = text.split(apiKey).join('[redacted]')
  text = text
    .replace(/\bBearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/\bsk-[\w-]{8,}/g, '[redacted]')
  return text.length > maxDiagnosticLength
    ? `${text.slice(0, maxDiagnosticLength - 1)}…`
    : text
}

/** Extracts an OpenAI-style `{ error: { message } }` from a response body. */
function providerError(body: string) {
  try {
    const parsed = providerErrorSchema.safeParse(JSON.parse(body))
    if (!parsed.success) return null
    const { message, metadata } = parsed.data.error
    const provider = metadata?.provider_name
    const upstream = upstreamError(metadata?.raw)
    const text = [message, provider ? `(provider ${provider})` : null]
      .filter(Boolean)
      .join(' ')
    return [text, upstream].filter(Boolean).join(': ') || null
  } catch {
    return null
  }
}

type ErrorWithCode = Error & { code?: unknown; errors?: Array<unknown> }

function failureCause(error: unknown): string {
  if (error instanceof Error && error.name === 'TimeoutError') return 'timeout'
  const cause =
    error instanceof Error && error.cause instanceof Error
      ? (error.cause as ErrorWithCode)
      : null
  const nested = cause?.errors?.find(
    (item): item is ErrorWithCode =>
      item instanceof Error && typeof (item as ErrorWithCode).code === 'string',
  )
  const code =
    typeof cause?.code === 'string' ? cause.code : (nested?.code as string)
  if (code) return `network ${code}`
  if (cause?.message) return `network ${cause.message}`
  return error instanceof Error ? `${error.name}: ${error.message}` : 'unknown'
}

async function readLimitedText(response: Response, maxBytes: number) {
  if (!response.body) return ''
  const reader = response.body.getReader()
  const chunks: Array<Uint8Array> = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw new RecipeImportError(
        'recognition-unavailable',
        `response larger than ${maxBytes} bytes`,
      )
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function messageText(
  content: z.infer<
    typeof completionSchema
  >['choices'][number]['message']['content'],
) {
  if (typeof content === 'string') return content
  if (!content) return ''
  return content
    .filter((part) => part.type === 'text' && part.text)
    .map((part) => part.text)
    .join('')
}

/** Parses the model's JSON answer, tolerating a surrounding code fence. */
export function parseRecognizedRecipe(
  text: string,
  finishReason?: string | null,
): RecognizedRecipe {
  const fenced = /^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/i.exec(text)
  const reason = finishReason ? `, finish_reason ${finishReason}` : ''
  let value: unknown
  try {
    value = JSON.parse(fenced ? fenced[1] : text)
  } catch {
    // The model's text is recipe content and is never logged.
    throw new RecipeImportError(
      'no-recipe',
      text.trim()
        ? `model output is not JSON${reason}`
        : `model output is empty${reason}`,
    )
  }
  const result = recognizedRecipeSchema.safeParse(value)
  if (result.success) return result.data
  const paths = [
    ...new Set(
      result.error.issues.map((issue) => issue.path.join('.') || '(root)'),
    ),
  ]
  throw new RecipeImportError(
    'no-recipe',
    `model output does not match the schema at ${paths.slice(0, 5).join(', ')}${reason}`,
  )
}

/**
 * Asks the configured OpenAI-compatible service to recognize a recipe. The
 * endpoint is operator configuration, not user input, so it is requested
 * directly rather than through `safeFetch`, which would block private
 * networks such as a local Ollama. An aborted `signal` rejects with its
 * reason instead of a `RecipeImportError`.
 */
export async function recognizeRecipe(
  config: Pick<RecognitionConfig, 'baseUrl' | 'model' | 'apiKey'>,
  images: Array<RecognitionImage>,
  {
    timeoutMs = recognitionTimeoutMs,
    maxResponseBytes = maxRecognitionResponseBytes,
    signal,
  }: RecognitionOptions = {},
): Promise<RecognizedRecipe> {
  let text: string
  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify(recognitionRequestBody(config.model, images)),
      redirect: 'error',
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
        : AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      const body = await readLimitedText(response, maxErrorBodyBytes).catch(
        () => '',
      )
      const message = providerError(body)
      throw new RecipeImportError(
        'recognition-unavailable',
        diagnosticText(
          `HTTP ${response.status}${message ? `: ${message}` : ''}`,
          config.apiKey,
        ),
      )
    }
    text = await readLimitedText(response, maxResponseBytes)
  } catch (error) {
    signal?.throwIfAborted()
    if (error instanceof RecipeImportError) throw error
    const cause = failureCause(error)
    throw new RecipeImportError(
      'recognition-unavailable',
      diagnosticText(
        cause === 'timeout' ? `timeout after ${timeoutMs / 1000} s` : cause,
        config.apiKey,
      ),
    )
  }

  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new RecipeImportError(
      'recognition-unavailable',
      'response is not JSON',
    )
  }
  const parsed = completionSchema.safeParse(json)
  if (!parsed.success) {
    // Some gateways answer errors with status 200 and an error object.
    const message = providerError(text)
    throw new RecipeImportError(
      'recognition-unavailable',
      diagnosticText(
        message
          ? `error in response: ${message}`
          : 'response is not a chat completion',
        config.apiKey,
      ),
    )
  }
  const [choice] = parsed.data.choices
  return parseRecognizedRecipe(
    messageText(choice.message.content),
    choice.finish_reason,
  )
}
