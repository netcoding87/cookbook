import nodemailer from 'nodemailer'

function requiredEnvironmentVariable(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is required`)
  return value
}

const port = Number(requiredEnvironmentVariable('SMTP_PORT'))
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('SMTP_PORT must be an integer between 1 and 65535')
}

const secureValue = requiredEnvironmentVariable('SMTP_SECURE')
if (secureValue !== 'true' && secureValue !== 'false') {
  throw new Error('SMTP_SECURE must be either true or false')
}

const transporter = nodemailer.createTransport({
  host: requiredEnvironmentVariable('SMTP_HOST'),
  port,
  secure: secureValue === 'true',
  auth: {
    user: requiredEnvironmentVariable('SMTP_USER'),
    pass: requiredEnvironmentVariable('SMTP_PASSWORD'),
  },
})
const from = requiredEnvironmentVariable('SMTP_FROM')

export async function sendAuthEmail({
  to,
  subject,
  text,
}: {
  to: string
  subject: string
  text: string
}) {
  const result = await transporter.sendMail({ from, to, subject, text })
  if (result.accepted.length === 0 || result.rejected.length > 0) {
    throw new Error('SMTP server did not accept the email recipient')
  }
  console.info('Authentication email accepted by SMTP server')
}
