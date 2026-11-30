import { passwordMaxLength, passwordMinLength } from './password-policy'

const messages: Record<string, string> = {
  INVALID_EMAIL: 'Bitte gib eine gültige E-Mail-Adresse ein.',
  INVALID_EMAIL_OR_PASSWORD: 'E-Mail-Adresse oder Passwort ist falsch.',
  INVALID_PASSWORD: 'Das Passwort ist falsch.',
  USER_NOT_FOUND: 'E-Mail-Adresse oder Passwort ist falsch.',
  EMAIL_NOT_VERIFIED: 'Bitte bestätige zuerst deine E-Mail-Adresse.',
  PASSWORD_TOO_SHORT: `Das Passwort muss mindestens ${passwordMinLength} Zeichen lang sein.`,
  PASSWORD_TOO_LONG: `Das Passwort darf höchstens ${passwordMaxLength} Zeichen lang sein.`,
  PASSWORD_REQUIREMENTS_NOT_MET:
    'Das Passwort erfüllt nicht alle Anforderungen.',
  USER_ALREADY_EXISTS: 'Für diese E-Mail-Adresse besteht bereits ein Konto.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    'Für diese E-Mail-Adresse besteht bereits ein Konto.',
  PROVIDER_NOT_FOUND: 'Dieser Anmeldedienst ist derzeit nicht verfügbar.',
  SESSION_EXPIRED: 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.',
  SESSION_NOT_FRESH: 'Bitte melde dich erneut an und versuche es noch einmal.',
  UNAUTHORIZED: 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.',
  INVALID_CONFIRMATION: 'Die E-Mail-Adresse stimmt nicht überein.',
  DELETION_RESULT_UNKNOWN:
    'Das Ergebnis der Löschung konnte nicht geprüft werden. Bitte prüfe, ob du dich noch anmelden kannst.',
  INVALID_TOKEN: 'Der Bestätigungslink ist ungültig.',
  TOKEN_EXPIRED: 'Der Bestätigungslink ist abgelaufen.',
}

export function getAuthErrorMessage(
  error: { code?: string },
  fallback: string,
) {
  return (error.code && messages[error.code]) || fallback
}
