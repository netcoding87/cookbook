// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { notifySuccess } from '@/lib/feedback'
import { findToast, queryToasts, renderPage } from './render'

describe('renderPage', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders toasts created through the feedback helper', async () => {
    await renderPage(<p>Seite</p>)

    act(() => notifySuccess('Gespeichert.'))

    expect(await findToast('Gespeichert.')).toBeVisible()
    expect(queryToasts()).toHaveLength(1)
    // Announced politely in a German-labelled region and left out of print.
    const region = screen.getByRole('region', { name: /Benachrichtigungen/ })
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toHaveAttribute('data-print-hide')
  })

  it('starts without toasts of earlier tests', async () => {
    await renderPage(<p>Seite</p>)

    expect(queryToasts()).toEqual([])
  })
})
