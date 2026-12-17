import { describe, expect, it } from 'vitest'
import {
  defaultPhotoImportDailyLimit,
  isPhotoImportEnabled,
  photoImportAvailability,
  readRecognitionConfig,
  recognitionModelInfo,
} from './recognition-config.server'

const complete = {
  RECIPE_VISION_BASE_URL: 'https://openrouter.ai/api/v1/',
  RECIPE_VISION_MODEL: 'anthropic/claude-sonnet',
  RECIPE_VISION_API_KEY: 'secret',
}

describe('readRecognitionConfig', () => {
  it('is enabled with base URL and model', () => {
    expect(readRecognitionConfig(complete)).toEqual({
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'anthropic/claude-sonnet',
      apiKey: 'secret',
      dailyLimit: defaultPhotoImportDailyLimit,
    })
    expect(isPhotoImportEnabled(complete)).toBe(true)
  })

  it('does not require an API key', () => {
    expect(
      readRecognitionConfig({
        RECIPE_VISION_BASE_URL: 'http://ollama:11434/v1',
        RECIPE_VISION_MODEL: 'qwen2.5vl',
      })?.apiKey,
    ).toBeNull()
  })

  it('is disabled without a base URL', () => {
    expect(
      readRecognitionConfig({ ...complete, RECIPE_VISION_BASE_URL: ' ' }),
    ).toBeNull()
  })

  it('is disabled without a model', () => {
    expect(
      readRecognitionConfig({ ...complete, RECIPE_VISION_MODEL: undefined }),
    ).toBeNull()
    expect(isPhotoImportEnabled({})).toBe(false)
  })

  it('is disabled with an invalid base URL', () => {
    expect(
      readRecognitionConfig({ ...complete, RECIPE_VISION_BASE_URL: 'nope' }),
    ).toBeNull()
    expect(
      readRecognitionConfig({
        ...complete,
        RECIPE_VISION_BASE_URL: 'ftp://example.com/v1',
      }),
    ).toBeNull()
  })

  it.each([
    ['25', 25],
    ['0', defaultPhotoImportDailyLimit],
    ['-3', defaultPhotoImportDailyLimit],
    ['1.5', defaultPhotoImportDailyLimit],
    ['viele', defaultPhotoImportDailyLimit],
  ])('parses the daily limit %s', (value, expected) => {
    expect(
      readRecognitionConfig({
        ...complete,
        RECIPE_PHOTO_IMPORT_DAILY_LIMIT: value,
      })?.dailyLimit,
    ).toBe(expected)
  })
})

describe('photoImportAvailability', () => {
  it('reports an enabled photo import without exposing settings', () => {
    expect(
      photoImportAvailability({
        RECIPE_VISION_BASE_URL: 'https://openrouter.ai/api/v1',
        RECIPE_VISION_MODEL: 'vision-model',
        RECIPE_VISION_API_KEY: 'secret-key',
      }),
    ).toEqual({ photoImportEnabled: true })
  })

  it('reports a disabled photo import', () => {
    expect(photoImportAvailability({})).toEqual({ photoImportEnabled: false })
  })
})

describe('recognitionModelInfo', () => {
  it('reports only the model of a complete configuration', () => {
    const info = recognitionModelInfo({
      ...complete,
      RECIPE_PHOTO_IMPORT_DAILY_LIMIT: '42',
    })
    expect(info).toEqual({ recognitionModel: 'anthropic/claude-sonnet' })
    const serialized = JSON.stringify(info)
    expect(serialized).not.toContain('openrouter')
    expect(serialized).not.toContain('secret')
    expect(serialized).not.toContain('42')
  })

  it.each([
    ['a missing base URL', { RECIPE_VISION_BASE_URL: undefined }],
    ['an invalid base URL', { RECIPE_VISION_BASE_URL: 'nope' }],
    ['a missing model', { RECIPE_VISION_MODEL: ' ' }],
  ])('reports no model with %s', (_, override) => {
    expect(recognitionModelInfo({ ...complete, ...override })).toEqual({
      recognitionModel: null,
    })
  })
})
