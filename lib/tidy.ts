/** Display clean-up for text typed by people (job titles, places, years). */

/** "Manager ( City Incharge )" → "Manager (City Incharge)"; collapses spaces. */
export function tidyTitle(s: string | null | undefined): string {
  return String(s || "").replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").replace(/\s+([,.])/g, "$1").trim()
}

/** "kolkata" / "NEW DELHI" → "Kolkata" / "New Delhi"; mixed case (e.g. "Sector 25, Gurugram") is left alone. */
export function tidyPlace(s: string | null | undefined): string | null {
  const t = tidyTitle(s)
  if (!t) return null
  if (t !== t.toLowerCase() && t !== t.toUpperCase()) return t
  return t.toLowerCase().replace(/(^|[\s,/(-])([a-z])/g, (_, a, b) => a + b.toUpperCase())
}

/** 13.6 → "13+ yrs", 4 → "4 yrs", 0.5 → "Under 1 yr". */
export function yearsLabel(n: number | null | undefined): string | null {
  if (n == null || !Number.isFinite(n) || n <= 0) return null
  if (n < 1) return "Under 1 yr"
  const w = Math.floor(n)
  return `${w}${n - w >= 0.25 ? "+" : ""} ${w === 1 && n - w < 0.25 ? "yr" : "yrs"}`
}
