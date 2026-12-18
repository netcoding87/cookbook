// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { renderPage } from './render'
import { notifySuccess } from '@/lib/feedback'

describe('renderPage', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders toasts created through the feedback helper', async () => {
    await renderPage(<p>Seite</p>)

    act(() => notifySuccess('Gespeichert.'))

    expect(await screen.findByText('Gespeichert.')).toBeVisible()
  })

  it('starts without toasts of earlier tests', async () => {
    await renderPage(<p>Seite</p>)

    expect(screen.queryByText('Gespeichert.')).not.toBeInTheDocument()
  })
})
