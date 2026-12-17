import { randomUUID } from 'node:crypto'
import { test as base, expect } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'

export { expect }

export type Account = { email: string; password: string }

export const password = 'Correct-horse-battery-staple1'

type MailpitSummary = { ID: string; To: Array<{ Address: string }> }

/** Waits for an email to the address and returns the first matching link. */
export async function emailLink(to: string, pattern: RegExp) {
  const mailpit = process.env.E2E_MAILPIT_URL
  if (!mailpit) throw new Error('E2E_MAILPIT_URL is not set')
  let link: string | undefined
  await expect
    .poll(
      async () => {
        const search = await fetch(
          `${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
        )
        const { messages } = (await search.json()) as {
          messages: Array<MailpitSummary>
        }
        for (const message of messages) {
          const detail = await fetch(`${mailpit}/api/v1/message/${message.ID}`)
          const { Text } = (await detail.json()) as { Text: string }
          link = Text.match(/https?:\/\/\S+/g)?.find((url) => pattern.test(url))
          if (link) return true
        }
        return false
      },
      { message: `email with a link to ${pattern} for ${to}` },
    )
    .toBe(true)
  return link as string
}

/** Better Auth rejects state-changing requests without a trusted origin. */
function authPost(request: APIRequestContext, path: string, data: object) {
  return request.post(`/api/auth/${path}`, {
    data,
    headers: { origin: new URL(process.env.BETTER_AUTH_URL ?? '').origin },
  })
}

/** Registers an account and confirms it with the link from Mailpit. */
export async function registerConfirmedAccount(
  request: APIRequestContext,
): Promise<Account> {
  const email = `e2e-${randomUUID()}@example.test`
  const signUp = await authPost(request, 'sign-up/email', {
    email,
    name: email,
    password,
  })
  expect(signUp.ok()).toBe(true)
  const verification = await request.get(
    await emailLink(email, /verify-email/),
    { maxRedirects: 0 },
  )
  expect(verification.status()).toBeLessThan(400)
  return { email, password }
}

/**
 * `account` is a fresh, confirmed account per test, so journeys never see
 * each other's recipes. `signedIn` additionally signs the page's browser
 * context in through the auth API.
 */
export const test = base.extend<{ account: Account; signedIn: Account }>({
  account: async ({ request }, use) => {
    await use(await registerConfirmedAccount(request))
  },
  signedIn: async ({ account, page }, use) => {
    const signIn = await authPost(page.request, 'sign-in/email', {
      email: account.email,
      password: account.password,
    })
    expect(signIn.ok()).toBe(true)
    await use(account)
  },
})
