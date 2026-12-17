import { vi } from 'vitest'

export type SentEmail = {
  from: string
  to: string
  subject: string
  text: string
}

/**
 * Captures the emails the application sends during integration tests. The
 * integration setup replaces nodemailer's transport with this one, so no
 * test reaches an SMTP server. Tests make delivery fail with
 * `emailMocks.sendMail.mockRejectedValueOnce(...)`.
 */
export const emailMocks = {
  messages: [] as Array<SentEmail>,
  sendMail: vi.fn((message: SentEmail) => {
    emailMocks.messages.push(message)
    return Promise.resolve({ accepted: [message.to], rejected: [] })
  }),
}
