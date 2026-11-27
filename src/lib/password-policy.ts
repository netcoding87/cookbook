export const passwordMinLength = 8
export const passwordMaxLength = 128

export function getPasswordRequirements(password: string) {
  return {
    minLength: Array.from(password).length >= passwordMinLength,
    maxLength: password.length <= passwordMaxLength,
    uppercase: /\p{Lu}/u.test(password),
    lowercase: /\p{Ll}/u.test(password),
    number: /\p{Nd}/u.test(password),
  }
}

export function isValidPassword(password: string) {
  return Object.values(getPasswordRequirements(password)).every(Boolean)
}
