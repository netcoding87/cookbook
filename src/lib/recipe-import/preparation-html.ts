/** Escapes text for use inside preparation HTML. */
export function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** Builds an ordered list of preparation steps; empty without steps. */
export function orderedStepList(steps: Array<string>) {
  return steps.length
    ? `<ol>${steps.map((step) => `<li>${escapeHtml(step).replace(/\n/g, '<br>')}</li>`).join('')}</ol>`
    : ''
}
