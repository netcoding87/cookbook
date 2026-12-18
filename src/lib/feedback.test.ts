import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  notifyPending,
  notifySuccess,
  pendingToastDuration,
  successToastDuration,
} from './feedback'
import { toaster } from '@/components/ui/toaster'

describe('feedback', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('acknowledges success with a short, closable success toast', () => {
    const create = vi.spyOn(toaster, 'create')

    notifySuccess('Gespeichert.')

    expect(create).toHaveBeenCalledWith({
      closable: true,
      duration: successToastDuration,
      title: 'Gespeichert.',
      type: 'success',
    })
  })

  it('reports pending synchronization with a longer informational toast', () => {
    const create = vi.spyOn(toaster, 'create')

    notifyPending('Gespeichert, folgt nach der Synchronisierung.')

    expect(create).toHaveBeenCalledWith({
      closable: true,
      duration: pendingToastDuration,
      title: 'Gespeichert, folgt nach der Synchronisierung.',
      type: 'info',
    })
    expect(pendingToastDuration).toBe(20_000)
    expect(pendingToastDuration).toBeGreaterThan(successToastDuration)
  })
})
