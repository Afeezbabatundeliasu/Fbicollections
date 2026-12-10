/**
 * Finds which listed delivery area a typed address belongs to.
 * "12 Admiralty Way, Lekki Phase 1" → Lekki · "benin city" → Benin · "V.I." → Victoria Island.
 * Same logic as server/src/lib/areaMatch.ts (the server price is final; this is the live preview).
 */
export interface Matchable {
  name: string
  aliases?: string[]
}

/** Lowercase, punctuation → spaces, single-spaced, padded so whole words can be found with " x ". */
export const normalizePlace = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/\./g, '') // "V.I." → "vi"
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `

/**
 * Returns the area whose name or alias appears as whole words in the texts.
 * Texts are tried in order (town first, then street), so "Ajah" in the town field
 * wins over "Lekki-Epe Expressway" in the street. Within one text the longest match
 * wins: "Victoria Island" beats "Island", "Amuwo Odofin" beats "Amuwo".
 */
export function matchArea<T extends Matchable>(areas: T[], texts: (string | null | undefined)[]): T | null {
  for (const text of texts) {
    if (!text?.trim()) continue
    const haystack = normalizePlace(text)
    let best: { area: T; len: number } | null = null
    for (const area of areas) {
      for (const term of [area.name, ...(area.aliases ?? [])]) {
        const needle = normalizePlace(term)
        if (needle.trim().length < 2) continue
        if (haystack.includes(needle) && (!best || needle.length > best.len)) best = { area, len: needle.length }
      }
    }
    if (best) return best.area
  }
  return null
}
