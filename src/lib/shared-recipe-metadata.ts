import { createServerFn } from '@tanstack/react-start'
import { setResponseHeaders } from '@tanstack/react-start/server'
import {
  resolveSharedRecipeMetadata,
  sharedRecipeHeaders,
} from './shared-recipe.server'

export const getSharedRecipeMetadata = createServerFn({ method: 'GET' })
  .validator((token: string) => token)
  .handler(({ data: token }) => {
    setResponseHeaders(new Headers(sharedRecipeHeaders))
    return resolveSharedRecipeMetadata(token)
  })
