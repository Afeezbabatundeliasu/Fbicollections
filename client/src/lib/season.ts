/**
 * Seasonal decorations: which look is showing right now.
 * Set in Admin → Content & banners → Seasonal decorations (published with the rest).
 * "auto" (the default) follows Lagos dates and switches itself off.
 */
export type SeasonMode = 'auto' | 'christmas' | 'newyear' | 'off'
export type Season = 'christmas' | 'newyear'

export interface SeasonalSettings {
  mode: SeasonMode
  /** Shown first in the top bar while the Christmas look is on (empty = none) */
  christmasMessage?: string
  /** Shown first in the top bar while the New Year look is on (empty = none) */
  newYearMessage?: string
}

/** Automatic dates (day of month, Lagos time) */
export const AUTO_DATES = { christmasFrom: 15, christmasTo: 26, newYearTo: 3 } as const

/** Month (1–12) and day in Lagos, whatever the visitor's own clock zone */
function lagosDate(now: Date) {
  const lagos = new Date(now.getTime() + 60 * 60 * 1000) // WAT = UTC+1, no daylight saving
  return { month: lagos.getUTCMonth() + 1, day: lagos.getUTCDate(), year: lagos.getUTCFullYear() }
}

export function activeSeason(settings: SeasonalSettings | undefined, now = new Date()): Season | null {
  const mode = settings?.mode ?? 'auto'
  if (mode === 'off') return null
  if (mode === 'christmas' || mode === 'newyear') return mode
  const { month, day } = lagosDate(now)
  if (month === 12 && day >= AUTO_DATES.christmasFrom && day <= AUTO_DATES.christmasTo) return 'christmas'
  if ((month === 12 && day > AUTO_DATES.christmasTo) || (month === 1 && day <= AUTO_DATES.newYearTo)) return 'newyear'
  return null
}

/** The year being welcomed: in December it's next year */
export function newYearNumber(now = new Date()) {
  const { month, year } = lagosDate(now)
  return month === 12 ? year + 1 : year
}

/** The top bar's festive line for the active season, or null */
export function seasonMessage(settings: SeasonalSettings | undefined, season: Season | null) {
  if (!season) return null
  const m = season === 'christmas' ? settings?.christmasMessage : settings?.newYearMessage
  return m?.trim() || null
}
