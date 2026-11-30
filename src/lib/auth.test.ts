import { beforeEach, describe, expect, it, vi } from 'vitest'

const emailMocks = vi.hoisted(() => {
  const sendMail = vi.fn()
  return {
    sendMail,
    createTransport: vi.fn(() => ({ sendMail })),
  }
})

vi.mock('nodemailer', () => ({
  default: { createTransport: emailMocks.createTransport },
}))

process.env.DATABASE_URL =
  process.env.AUTH_TEST_DATABASE_URL ??
  'postgresql://test:test@localhost:5432/test'
process.env.BETTER_AUTH_URL = 'http://localhost:5371'
process.env.BETTER_AUTH_SECRET = 'test-secret-that-is-not-for-production'
process.env.SMTP_HOST = 'smtp.example.test'
process.env.SMTP_PORT = '587'
process.env.SMTP_SECURE = 'false'
process.env.SMTP_USER = 'smtp-test-user'
process.env.SMTP_PASSWORD = 'smtp-test-password'
process.env.SMTP_FROM = 'Cookbook <no-reply@example.test>'

const { auth, getSessionFromRequest } = await import('./auth')

const testUser = {
  id: 'user-1',
  name: 'Reader',
  email: 'reader@example.test',
  emailVerified: false,
  createdAt: new Date(),
  updatedAt: new Date(),
}

describe('Better Auth configuration', () => {
  beforeEach(() => {
    emailMocks.sendMail.mockReset()
    emailMocks.sendMail.mockResolvedValue({
      accepted: ['reader@example.test'],
      rejected: [],
    })
  })

  it('requires verified email before password sign-in', () => {
    expect(auth.options.emailAndPassword).toMatchObject({
      enabled: true,
      requireEmailVerification: true,
      autoSignIn: false,
    })
  })

  it.each([false, true])(
    'starts in production without social providers (obsolete credentials: %s)',
    async (withCredentials) => {
      vi.stubEnv('NODE_ENV', 'production')
      for (const provider of ['GOOGLE', 'MICROSOFT', 'APPLE']) {
        vi.stubEnv(`${provider}_CLIENT_ID`, withCredentials ? 'old-id' : '')
        vi.stubEnv(
          `${provider}_CLIENT_SECRET`,
          withCredentials ? 'old-secret' : '',
        )
      }

      try {
        vi.resetModules()
        const { auth: productionAuth } = await import('./auth')
        expect((await productionAuth.$context).socialProviders).toEqual([])
        expect(productionAuth.options.account.accountLinking.enabled).toBe(
          false,
        )
      } finally {
        vi.unstubAllEnvs()
      }
    },
  )

  it('serves the session handler without a session cookie', async () => {
    const response = await auth.handler(
      new Request('http://localhost:5371/api/auth/get-session'),
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toBeNull()
    await expect(
      getSessionFromRequest(new Request('http://localhost:5371')),
    ).resolves.toBeNull()
  })

  it('sends verification emails to the user and deletes accounts directly', async () => {
    const verificationUrl = 'https://cookbook.example.test/verify?token=verify'
    await auth.options.emailVerification.sendVerificationEmail({
      user: testUser,
      url: verificationUrl,
      token: 'verify',
    })
    expect(emailMocks.sendMail).toHaveBeenLastCalledWith({
      from: 'Cookbook <no-reply@example.test>',
      to: testUser.email,
      subject: 'Verify your Cookbook email address',
      text: expect.stringContaining(verificationUrl),
    })

    expect(auth.options.user.deleteUser).toMatchObject({
      enabled: true,
    })
    expect(auth.options.user.deleteUser).not.toHaveProperty(
      'sendDeleteAccountVerification',
    )
  })

  it('propagates SMTP failures and rejected recipients', async () => {
    emailMocks.sendMail.mockRejectedValueOnce(new Error('SMTP unavailable'))
    await expect(
      auth.options.emailVerification.sendVerificationEmail({
        user: testUser,
        url: 'https://cookbook.example.test/verify?token=verify',
        token: 'verify',
      }),
    ).rejects.toThrow('SMTP unavailable')

    emailMocks.sendMail.mockResolvedValueOnce({
      accepted: [],
      rejected: [testUser.email],
    })
    await expect(
      auth.options.emailVerification.sendVerificationEmail({
        user: testUser,
        url: 'https://cookbook.example.test/verify?token=verify',
        token: 'verify',
      }),
    ).rejects.toThrow('SMTP server did not accept the email recipient')
  })
})
