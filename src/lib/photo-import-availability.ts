import { createServerFn } from '@tanstack/react-start'
import { photoImportAvailability } from '@/lib/recipe-import/recognition-config.server'

export type { PhotoImportAvailability } from '@/lib/recipe-import/recognition-config.server'

/** Reports only whether photo import is configured, never its settings. */
export const getPhotoImportAvailability = createServerFn({
  method: 'GET',
}).handler(() => photoImportAvailability())
