export const defaultPhotoImportDailyLimit = 100

export type RecognitionConfig = {
  baseUrl: string
  model: string
  apiKey: string | null
  dailyLimit: number
}

type Env = Record<string, string | undefined>

function baseUrlFrom(value: string | undefined) {
  const trimmed = value?.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.href.replace(/\/+$/, '')
  } catch {
    return null
  }
}

function dailyLimitFrom(value: string | undefined) {
  const trimmed = value?.trim()
  if (!trimmed || !/^\d+$/.test(trimmed)) return defaultPhotoImportDailyLimit
  const limit = Number(trimmed)
  return Number.isSafeInteger(limit) && limit > 0
    ? limit
    : defaultPhotoImportDailyLimit
}

/**
 * Reads the optional recognition service configuration. Photo import is
 * enabled only with a valid `http(s)` base URL and a model.
 */
export function readRecognitionConfig(
  env: Env = process.env,
): RecognitionConfig | null {
  const baseUrl = baseUrlFrom(env.RECIPE_VISION_BASE_URL)
  const model = env.RECIPE_VISION_MODEL?.trim()
  if (!baseUrl || !model) return null
  return {
    baseUrl,
    model,
    apiKey: env.RECIPE_VISION_API_KEY?.trim() || null,
    dailyLimit: dailyLimitFrom(env.RECIPE_PHOTO_IMPORT_DAILY_LIMIT),
  }
}

export function isPhotoImportEnabled(env: Env = process.env) {
  return readRecognitionConfig(env) !== null
}

export type PhotoImportAvailability = { photoImportEnabled: boolean }

/** Availability for the client, without exposing any settings. */
export function photoImportAvailability(
  env: Env = process.env,
): PhotoImportAvailability {
  return { photoImportEnabled: isPhotoImportEnabled(env) }
}

export type RecognitionModelInfo = { recognitionModel: string | null }

/**
 * The configured model for the About page. It is reported only while photo
 * recognition is enabled and never includes the address, key, or limit.
 */
export function recognitionModelInfo(
  env: Env = process.env,
): RecognitionModelInfo {
  return { recognitionModel: readRecognitionConfig(env)?.model ?? null }
}
