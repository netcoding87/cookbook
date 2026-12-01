import { createFileRoute } from '@tanstack/react-router'
import { auth, getRecipeSession } from '@/lib/auth'
import { sendAuthEmail } from '@/lib/email'

async function deleteAccount(request: Request) {
  const session = await getRecipeSession(request)
  if (!request.headers.get('X-Cookbook-Session') || !session) {
    return Response.json(
      { code: 'UNAUTHORIZED' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  let body: unknown
  try {
    body = await request.clone().json()
  } catch {
    return Response.json(
      { code: 'INVALID_CONFIRMATION' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (
    typeof body !== 'object' ||
    body === null ||
    !('confirmationEmail' in body) ||
    body.confirmationEmail !== session.user.email ||
    'token' in body ||
    'password' in body
  ) {
    return Response.json(
      { code: 'INVALID_CONFIRMATION' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const response = await auth.handler(request)
  if (!response.ok) return response
  let result: unknown
  try {
    result = await response.clone().json()
  } catch (error) {
    console.error(
      'Antwort der Kontolöschung konnte nicht gelesen werden:',
      error,
    )
    return Response.json(
      { code: 'DELETION_RESULT_UNKNOWN' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (
    typeof result !== 'object' ||
    result === null ||
    !('success' in result) ||
    result.success !== true ||
    !('message' in result) ||
    result.message !== 'User deleted'
  ) {
    console.error('Die Kontolöschung lieferte eine unerwartete Antwort.')
    return Response.json(
      { code: 'DELETION_RESULT_UNKNOWN' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  let notificationSent = true
  try {
    await sendAuthEmail({
      to: session.user.email,
      subject: 'Dein Cookbook-Konto wurde gelöscht',
      text: 'Schade, dass du uns verlässt. Dein Cookbook-Konto und alle damit verbundenen Rezepte und Daten wurden endgültig gelöscht.\n\nDu kannst jederzeit ein neues Konto erstellen. Wir würden uns freuen, dich wieder bei Cookbook begrüßen zu dürfen.',
    })
  } catch (error) {
    notificationSent = false
    console.error(
      'Bestätigung der Kontolöschung konnte nicht gesendet werden:',
      error,
    )
  }

  const headers = new Headers(response.headers)
  headers.delete('content-length')
  headers.set('Cache-Control', 'no-store')
  return Response.json({ success: true, notificationSent }, { headers })
}

export async function handleAuthRequest({ request }: { request: Request }) {
  const url = new URL(request.url)
  const isResetRequest =
    request.method === 'POST' &&
    url.pathname === '/api/auth/request-password-reset'
  const isResetCallback =
    request.method === 'GET' &&
    url.pathname.startsWith('/api/auth/reset-password/')
  const isResetSubmission =
    request.method === 'POST' && url.pathname === '/api/auth/reset-password'
  const recoveryHeaders = {
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  }
  if (isResetRequest) {
    let body: unknown
    try {
      body = await request.clone().json()
    } catch {
      return Response.json(
        { error: 'Ungültige Anfrage.' },
        { status: 400, headers: recoveryHeaders },
      )
    }
    if (
      typeof body !== 'object' ||
      body === null ||
      !('redirectTo' in body) ||
      body.redirectTo !== '/reset-password'
    ) {
      return Response.json(
        { error: 'Ungültiges Weiterleitungsziel.' },
        { status: 400, headers: recoveryHeaders },
      )
    }
  }
  const callbackURLs = url.searchParams.getAll('callbackURL')
  if (
    isResetCallback &&
    (callbackURLs.length !== 1 || callbackURLs[0] !== '/reset-password')
  ) {
    return Response.json(
      { error: 'Ungültiges Weiterleitungsziel.' },
      { status: 400, headers: recoveryHeaders },
    )
  }
  if (
    request.method === 'GET' &&
    url.pathname === '/api/auth/delete-user/callback'
  ) {
    return Response.json(
      { error: 'Dieser Bestätigungslink wird nicht mehr unterstützt.' },
      { status: 410, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (request.method === 'POST' && url.pathname === '/api/auth/delete-user')
    return deleteAccount(request)
  if (
    request.method === 'POST' &&
    url.pathname === '/api/auth/change-password' &&
    request.headers.has('X-Cookbook-Session') &&
    !(await getRecipeSession(request))
  ) {
    return Response.json(
      { error: 'Authentifizierung erforderlich.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  const response = await auth.handler(request)
  if (!isResetRequest && !isResetCallback && !isResetSubmission) return response
  const headers = new Headers(response.headers)
  for (const [name, value] of Object.entries(recoveryHeaders)) {
    headers.set(name, value)
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: handleAuthRequest,
      POST: handleAuthRequest,
    },
  },
})
