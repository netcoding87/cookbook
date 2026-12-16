/**
 * Navigation options shared by all routes. A page that is not ready within
 * `defaultPendingMs` is replaced by its route's pending component instead of
 * keeping the previous page under the new URL, and links start loading their
 * target route's code on hover, focus or touch start.
 */
export const routerNavigationOptions = {
  defaultPendingMs: 200,
  defaultPreload: 'intent',
} as const
