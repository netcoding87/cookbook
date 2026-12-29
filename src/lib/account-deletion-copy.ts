// The farewell after an account deletion, shared by the confirmation page and
// the notification email so both always say the same thing.
export const accountDeletionEmailSubject = 'Dein Cookbook-Konto wurde gelöscht'

export const accountDeletionFarewell = [
  'Schade, dass du uns verlässt. Dein Cookbook-Konto und alle damit verbundenen Rezepte und Daten wurden endgültig gelöscht.',
  'Du kannst jederzeit ein neues Konto erstellen. Wir würden uns freuen, dich wieder bei Cookbook begrüßen zu dürfen.',
] as const

export const accountDeletionEmailText = accountDeletionFarewell.join('\n\n')
