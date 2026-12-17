// @vitest-environment jsdom
import { HttpResponse, http } from 'msw'
import { expect, it } from 'vitest'
import { server, takeUnhandledRequests } from './server'

it('answers relative application requests from the handlers', async () => {
  server.use(http.get('*/api/probe', () => HttpResponse.json({ ok: true })))

  const response = await fetch('/api/probe')

  expect(await response.json()).toEqual({ ok: true })
})

it('answers an unhandled request with an error and records it', async () => {
  const response = await fetch('https://unhandled.example.test/recipes', {
    method: 'POST',
  })

  expect(response.status).toBe(500)

  // Taken here so the setup's afterEach guard does not fail this test.
  expect(takeUnhandledRequests()).toEqual([
    'POST https://unhandled.example.test/recipes',
  ])
})
