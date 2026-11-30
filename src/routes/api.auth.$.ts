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
  return auth.handler(request)
}

export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: handleAuthRequest,
      POST: handleAuthRequest,
    },
  },
})
