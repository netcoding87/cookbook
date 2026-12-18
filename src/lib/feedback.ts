import { toaster } from '@/components/ui/toaster'

/** How long a plain success confirmation stays visible. */
export const successToastDuration = 5_000

/** How long a stored change pending synchronization stays visible. */
export const pendingToastDuration = 20_000

/**
 * Acknowledges a successfully completed request. Failures and page states
 * are never reported through toasts; they stay inline in their context.
 */
export function notifySuccess(title: string) {
  toaster.create({
    closable: true,
    duration: successToastDuration,
    title,
    type: 'success',
  })
}

/**
 * Informs that the server stored a change that synchronization has not
 * delivered yet. Stays longer than a success toast and is no error.
 */
export function notifyPending(title: string) {
  toaster.create({
    closable: true,
    duration: pendingToastDuration,
    title,
    type: 'info',
  })
}
