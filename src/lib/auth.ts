import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { sendAuthEmail } from './email'
import {
  isValidPassword,
  passwordMaxLength,
  passwordMinLength,
} from './password-policy'
import { db } from '@/db'
import { account, session, user as userTable, verification } from '@/db/schema'

function requiredEnvironmentVariable(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is required`)
  return value
}

function socialProviderCredentials(
  provider: string,
  clientIdName: string,
  clientSecretName: string,
) {
  const clientId = process.env[clientIdName]
  const clientSecret = process.env[clientSecretName]

  if (!clientId && !clientSecret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`${clientIdName} and ${clientSecretName} are required`)
    }
    console.warn(
      `${provider} sign-in is disabled because ${clientIdName} and ${clientSecretName} are not set`,
    )
    return undefined
  }

  if (!clientId || !clientSecret) {
    throw new Error(
      `${clientIdName} and ${clientSecretName} must be set together`,
    )
  }

  return { clientId, clientSecret }
}

const google = socialProviderCredentials(
  'Google',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
)
const microsoft = socialProviderCredentials(
  'Microsoft',
  'MICROSOFT_CLIENT_ID',
  'MICROSOFT_CLIENT_SECRET',
)
const apple = socialProviderCredentials(
  'Apple',
  'APPLE_CLIENT_ID',
  'APPLE_CLIENT_SECRET',
)

export const auth = betterAuth({
  appName: 'Cookbook',
  baseURL: requiredEnvironmentVariable('BETTER_AUTH_URL'),
  secret: requiredEnvironmentVariable('BETTER_AUTH_SECRET'),
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user: userTable, session, account, verification },
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    autoSignIn: false,
    minPasswordLength: passwordMinLength,
    maxPasswordLength: passwordMaxLength,
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) =>
      sendAuthEmail({
        to: user.email,
        subject: 'Verify your Cookbook email address',
        text: `To verify your email address, visit this link:\n\n${url}`,
      }),
  },
  hooks: {
    before: createAuthMiddleware((context) => {
      const password =
        context.path === '/sign-up/email'
          ? context.body?.password
          : context.path === '/change-password' ||
              context.path === '/reset-password'
            ? context.body?.newPassword
            : undefined

      if (typeof password === 'string' && !isValidPassword(password)) {
        throw APIError.from('BAD_REQUEST', {
          code: 'PASSWORD_REQUIREMENTS_NOT_MET',
          message: 'Password does not meet the requirements',
        })
      }
      return Promise.resolve()
    }),
  },
  socialProviders: {
    ...(google ? { google } : {}),
    ...(microsoft ? { microsoft } : {}),
    ...(apple ? { apple } : {}),
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: [],
      requireLocalEmailVerified: true,
      allowDifferentEmails: false,
    },
  },
  user: {
    deleteUser: {
      enabled: true,
      sendDeleteAccountVerification: async ({ user, url }) =>
        sendAuthEmail({
          to: user.email,
          subject: 'Confirm your Cookbook account deletion',
          text: `To permanently delete your account and its recipes, visit this link:\n\n${url}`,
        }),
    },
  },
  plugins: [tanstackStartCookies()],
})

export function getSessionFromRequest(request: Request) {
  return auth.api.getSession({ headers: request.headers })
}

export async function getAuthenticatedSession(request: Request) {
  const authSession = await getSessionFromRequest(request)
  return authSession?.user.emailVerified ? authSession : null
}

export async function getRecipeSession(request: Request) {
  const authSession = await getAuthenticatedSession(request)
  const expectedSession = request.headers.get('X-Cookbook-Session')
  if (expectedSession && expectedSession !== authSession?.session.id)
    return null
  return authSession
}
