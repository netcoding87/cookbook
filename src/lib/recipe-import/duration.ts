const durationPattern =
  /^P(?:(\d+(?:[.,]\d+)?)D)?(?:T(?:(\d+(?:[.,]\d+)?)H)?(?:(\d+(?:[.,]\d+)?)M)?(?:(\d+(?:[.,]\d+)?)S)?)?$/i

function part(value: string | undefined) {
  return value ? Number(value.replace(',', '.')) : 0
}

/** Formats an ISO 8601 duration such as `PT1H30M` as `1 Std. 30 Min.`. */
export function formatIsoDuration(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const match = durationPattern.exec(value.trim())
  if (!match || value.trim() === 'P' || value.trim().toUpperCase() === 'PT')
    return null

  const totalMinutes = Math.round(
    part(match[1]) * 24 * 60 +
      part(match[2]) * 60 +
      part(match[3]) +
      part(match[4]) / 60,
  )
  if (totalMinutes <= 0) return null

  const days = Math.floor(totalMinutes / (24 * 60))
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60)
  const minutes = totalMinutes % 60
  return [
    days ? `${days} ${days === 1 ? 'Tag' : 'Tage'}` : null,
    hours ? `${hours} Std.` : null,
    minutes ? `${minutes} Min.` : null,
  ]
    .filter(Boolean)
    .join(' ')
}
