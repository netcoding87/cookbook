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

export const auth = betterAuth({
  appName: 'Cookbook',
  baseURL: requiredEnvironmentVariable('BETTER_AUTH_URL'),
  secret: requiredEnvironmentVariable('BETTER_AUTH_SECRET'),
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user: userTable, session, account, verification },
  }),
  databaseHooks: {
    user: {
      create: {
        before: (user) =>
          Promise.resolve({ data: { ...user, name: user.email } }),
      },
      update: {
        before: (user) => {
          if (user.email !== undefined) {
            return Promise.resolve({ data: { ...user, name: user.email } })
          }
          if (user.name !== undefined) {
            throw APIError.from('BAD_REQUEST', {
              code: 'NAME_UPDATE_NOT_SUPPORTED',
              message: 'Account names cannot be updated',
            })
          }
          return Promise.resolve()
        },
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    autoSignIn: false,
    minPasswordLength: passwordMinLength,
    maxPasswordLength: passwordMaxLength,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      try {
        await sendAuthEmail({
          to: user.email,
          subject: 'Reset your Cookbook password',
          text: `To reset your password, visit this link:\n\n${url}`,
        })
      } catch {
        console.error('Password reset email delivery failed')
      }
    },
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
  account: {
    accountLinking: {
      enabled: false,
    },
  },
  user: {
    deleteUser: {
      enabled: true,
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
