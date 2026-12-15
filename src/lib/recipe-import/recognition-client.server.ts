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
}

const completionSchema = z.object({
  choices: z
    .array(
      z.object({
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
      throw new RecipeImportError('recognition-unavailable')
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
export function parseRecognizedRecipe(text: string): RecognizedRecipe {
  const fenced = /^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/i.exec(text)
  try {
    const result = recognizedRecipeSchema.safeParse(
      JSON.parse(fenced ? fenced[1] : text),
    )
    if (result.success) return result.data
  } catch {
    // Reported below.
  }
  throw new RecipeImportError('no-recipe')
}

/**
 * Asks the configured OpenAI-compatible service to recognize a recipe. The
 * endpoint is operator configuration, not user input, so it is requested
 * directly rather than through `safeFetch`, which would block private
 * networks such as a local Ollama.
 */
export async function recognizeRecipe(
  config: Pick<RecognitionConfig, 'baseUrl' | 'model' | 'apiKey'>,
  images: Array<RecognitionImage>,
  {
    timeoutMs = recognitionTimeoutMs,
    maxResponseBytes = maxRecognitionResponseBytes,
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
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      await response.body?.cancel()
      throw new RecipeImportError('recognition-unavailable')
    }
    text = await readLimitedText(response, maxResponseBytes)
  } catch (error) {
    if (error instanceof RecipeImportError) throw error
    throw new RecipeImportError('recognition-unavailable')
  }

  let completion: z.infer<typeof completionSchema>
  try {
    const parsed = completionSchema.safeParse(JSON.parse(text))
    if (!parsed.success) throw new Error('Invalid completion')
    completion = parsed.data
  } catch {
    throw new RecipeImportError('recognition-unavailable')
  }
  return parseRecognizedRecipe(
    messageText(completion.choices[0].message.content),
  )
}
