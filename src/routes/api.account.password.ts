import { createFileRoute } from '@tanstack/react-router'
import { and, eq, isNotNull } from 'drizzle-orm'
import { db } from '@/db'
import { account } from '@/db/schema'
import { getRecipeSession } from '@/lib/auth'

export async function getPasswordAvailability({
  request,
}: {
  request: Request
}) {
  const headers = { 'Cache-Control': 'no-store' }
  try {
    const session = await getRecipeSession(request)
    if (!session) {
      return Response.json(
        { error: 'Authentifizierung erforderlich.' },
        { status: 401, headers },
      )
    }
    const credentials = await db
      .select({ id: account.id })
      .from(account)
      .where(
        and(
          eq(account.userId, session.user.id),
          eq(account.providerId, 'credential'),
          isNotNull(account.password),
        ),
      )
      .limit(1)
    return Response.json({ hasPassword: credentials.length > 0 }, { headers })
  } catch (error) {
    console.error('Passwortstatus konnte nicht geladen werden:', error)
    return Response.json(
      { error: 'Passwortstatus konnte nicht geladen werden.' },
      { status: 500, headers },
    )
  }
}

export const Route = createFileRoute('/api/account/password')({
  server: { handlers: { GET: getPasswordAvailability } },
})
