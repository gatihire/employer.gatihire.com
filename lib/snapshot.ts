/**
 * The candidate snapshot: the same data points, cleaned the same way, for the
 * list row, the board card and the profile header (decided 6 Dec: two clear
 * signals — CV match % and the call verdict — never a blended score).
 *
 * Pure. KEEP IDENTICAL in admin.gatihire.com/lib/snapshot.ts (drift test).
 */

export type Band = "high" | "mid" | "low"
export type VerdictKey = "strong_fit" | "good_fit" | "possible_fit" | "not_fit"

/**
 * Client-safe (decided 6 Dec): we only share candidates we stand behind, so
 * the client sees positive call verdicts as labels and anything else as a
 * neutral "Screened by call". Admin/HR keep the real verdicts.
 */
export const VERDICT: Record<VerdictKey, { label: string; tone: "ok" | "info" | "warn" | "muted" }> = {
  strong_fit: { label: "Strong on call", tone: "ok" },
  good_fit: { label: "Good on call", tone: "info" },
  possible_fit: { label: "Screened by call", tone: "muted" },
  not_fit: { label: "Screened by call", tone: "muted" },
}
/** Below this the client sees "CV reviewed", not a number. */
export const CV_SHOW_MIN = 60

export type SnapshotInput = {
  headline: { name: string; current_role: string | null; current_company: string | null; experience_years: number | null; location: string | null }
  facts: { label: string; value: string }[]
  verdict: string | null
  call_available: boolean
  recording_available: boolean
  resume_score: number | null
  must_haves?: { met: number; partial: number; total: number } | null
  cv_counts?: { pros: number; gaps: number } | null
  why?: string | null
  hr_note?: string | null
}

export type Snapshot = {
  name: string
  role: string | null
  cv: { score: number; band: Band } | null
  /** CV was reviewed but scored under CV_SHOW_MIN: show "CV reviewed", no number. */
  cvReviewed: boolean
  call: { label: string; tone: "ok" | "info" | "warn" | "muted" } | null
  noCall: boolean
  recording: boolean
  mustHaves: string | null
  cvLine: string | null
  facts: { key: "exp" | "notice" | "ctc" | "city"; label: string; value: string; good?: boolean }[]
  why: string | null
}

export const band = (score: number): Band => (score >= 80 ? "high" : score >= 60 ? "mid" : "low")

const fact = (s: SnapshotInput, label: string) => s.facts.find((f) => f.label === label)?.value?.trim() || null

/** "6" / "7.5" / "4 LPA" / "650000" / "6,50,000" / "1.2 Cr" → "₹6 L" style. Unparseable → as written. */
export function ctc(raw: string | null): string | null {
  if (!raw) return null
  const t = raw.toLowerCase().replace(/,/g, "").trim()
  const n = Number((t.match(/\d+(?:\.\d+)?/) || [])[0])
  if (!Number.isFinite(n) || n <= 0) return raw.trim().slice(0, 24)
  const monthly = /month|\bpm\b|\/m\b|per m/.test(t)
  let lakhs: number
  if (/\bcr|crore/.test(t)) lakhs = n * 100
  else if (/\d\s*(l|lpa|lakh|lakhs|lac|lacs)\b/.test(t) || /\b(lpa|lakh|lakhs|lac|lacs)\b/.test(t)) lakhs = n * (monthly ? 12 : 1)
  else if (/\d\s*k\b/.test(t)) lakhs = (n * 1000 * (monthly ? 12 : 1)) / 100000
  else if (n >= 1000) lakhs = (n * (monthly ? 12 : 1)) / 100000
  else lakhs = n // a bare small number is lakhs per year in our forms
  if (lakhs >= 100) return `₹${+(lakhs / 100).toFixed(2)} Cr`
  return `₹${+lakhs.toFixed(lakhs < 10 ? 1 : 0)} L`
}

/** "30 Days" → "30 days", "immediate joiner" → "Immediate". */
export function notice(raw: string | null): { value: string; days: number } | null {
  if (!raw) return null
  const t = raw.toLowerCase().trim()
  if (/immediate|serving|\b0\s*days?\b|available now/.test(t)) return { value: "Immediate", days: 0 }
  const n = Number((t.match(/\d+(?:\.\d+)?/) || [])[0])
  if (!Number.isFinite(n)) return { value: raw.trim().slice(0, 20), days: 999 }
  if (/month/.test(t)) return { value: `${n} month${n === 1 ? "" : "s"}`, days: n * 30 }
  if (/week/.test(t)) return { value: `${n} week${n === 1 ? "" : "s"}`, days: n * 7 }
  return { value: `${n} days`, days: n }
}

const STATES = new Set([
  "india", "andhra pradesh", "arunachal pradesh", "assam", "bihar", "chhattisgarh", "goa", "gujarat", "haryana", "himachal pradesh",
  "jharkhand", "karnataka", "kerala", "madhya pradesh", "maharashtra", "manipur", "meghalaya", "mizoram", "nagaland", "odisha", "orissa",
  "punjab", "rajasthan", "sikkim", "tamil nadu", "telangana", "tripura", "uttar pradesh", "uttarakhand", "west bengal", "ncr", "delhi ncr",
  "jammu and kashmir", "ladakh", "chandigarh", "puducherry",
])
const CITIES = new Set(["delhi", "new delhi", "mumbai", "kolkata", "chennai", "bengaluru", "bangalore", "hyderabad", "pune", "ahmedabad", "gurugram", "gurgaon", "noida"])

/** "Palam Colony, Delhi, India" → "Delhi"; "Kolkata, West Bengal" → "Kolkata". Junk → null. */
export function city(raw: string | null): string | null {
  if (!raw) return null
  const parts = raw.split(",").map((p) => p.trim()).filter(Boolean)
  if (!parts.length || !/^[A-Z]/.test(parts[0])) return null
  const known = parts.find((p) => CITIES.has(p.toLowerCase()))
  if (known) return known
  const kept = parts.filter((p) => !STATES.has(p.toLowerCase()))
  return (kept.length ? kept[0] : parts[0]).slice(0, 30)
}

export function snapshot(s: SnapshotInput): Snapshot {
  const h = s.headline
  const exp = h.experience_years
  const nt = notice(fact(s, "Notice period"))
  const pay = ctc(fact(s, "Expected CTC"))
  const c = city(h.location)
  const facts: Snapshot["facts"] = []
  if (exp != null && exp > 0) facts.push({ key: "exp", label: "Experience", value: `${+exp.toFixed(1)} yrs` })
  if (nt) facts.push({ key: "notice", label: "Notice", value: nt.value, good: nt.days <= 15 })
  if (pay) facts.push({ key: "ctc", label: "Expects", value: pay })
  if (c) facts.push({ key: "city", label: "Location", value: c })
  const mh = s.must_haves && s.must_haves.total > 0 ? `${Math.floor(s.must_haves.met + s.must_haves.partial / 2)}/${s.must_haves.total} must-haves` : null
  const cvLine = !mh && s.cv_counts && (s.cv_counts.pros || s.cv_counts.gaps)
    ? [s.cv_counts.pros ? `${s.cv_counts.pros} strength${s.cv_counts.pros === 1 ? "" : "s"}` : null, s.cv_counts.gaps ? `${s.cv_counts.gaps} gap${s.cv_counts.gaps === 1 ? "" : "s"}` : null].filter(Boolean).join(" · ")
    : null
  const v = s.verdict && s.verdict in VERDICT ? VERDICT[s.verdict as VerdictKey] : null
  return {
    name: h.name,
    role: [h.current_role, h.current_company && `at ${h.current_company}`].filter(Boolean).join(" ") || null,
    cv: s.resume_score != null && Number(s.resume_score) >= CV_SHOW_MIN ? { score: Math.round(Number(s.resume_score)), band: band(Number(s.resume_score)) } : null,
    cvReviewed: s.resume_score != null && Number.isFinite(Number(s.resume_score)) && Number(s.resume_score) < CV_SHOW_MIN,
    call: s.call_available && v ? v : null,
    noCall: !s.call_available,
    recording: !!s.recording_available,
    mustHaves: mh,
    cvLine,
    facts,
    why: (s.why || s.hr_note || "").trim() || null,
  }
}
