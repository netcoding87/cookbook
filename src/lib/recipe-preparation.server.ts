import sanitizeHtml from 'sanitize-html'

export function sanitizeRecipePreparation(value: string) {
  return sanitizeHtml(value, {
    allowedTags: ['p', 'br', 'strong', 'em', 'u', 'ul', 'ol', 'li'],
    allowedAttributes: {},
  })
}
