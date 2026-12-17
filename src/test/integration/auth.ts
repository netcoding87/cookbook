import { emailMocks } from './email'
import { handleAuthRequest } from '@/routes/api.auth.$'

export const baseURL = process.env.BETTER_AUTH_URL
export const testEmail = 'auth-flow@example.test'
export const testPassword = 'Correct-horse-battery-staple1'

/** Sends a request to the Better Auth handler. */
export function request(path: string, init?: RequestInit) {
  return handleAuthRequest({
    request: new Request(`${baseURL}/api/auth/${path}`, init),
  })
}

/** Returns the cookies an auth response set, as a request cookie header. */
export function cookieHeader(response: Response) {
  const cookies = response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';', 1)[0])
  if (cookies.length === 0)
    throw new Error('Auth response did not set a cookie')
  return cookies.join('; ')
}

/**
 * Registers a user, confirms the address with the link from the captured
 * verification email, signs in, and returns the session cookie header.
 */
export async function createVerifiedSession(email: string, name: string) {
  const signup = await request('sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, email, password: testPassword }),
  })
  if (!signup.ok) throw new Error('Test user sign-up failed')

  const verificationLink = emailMocks.messages
    .at(-1)
    ?.text.match(/https?:\/\/[^\s]+/)?.[0]
  if (!verificationLink) {
    throw new Error('Verification email did not contain a link')
  }
  const verificationResponse = await handleAuthRequest({
    request: new Request(verificationLink, { redirect: 'manual' }),
  })
  if (![200, 302, 303].includes(verificationResponse.status)) {
    throw new Error('Test user email verification failed')
  }

  const signin = await request('sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: testPassword }),
  })
  if (!signin.ok) throw new Error('Test user sign-in failed')
  return cookieHeader(signin)
}
