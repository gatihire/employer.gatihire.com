/**
 * Interview rules shared by the portal UI and the API. Pure (tested).
 * All times are entered and shown in IST and stored as ISO (UTC).
 */

export const MODES = [
  { id: "video", label: "Video call" },
  { id: "phone", label: "Phone call" },
  { id: "in_person", label: "In person" },
] as const
export type Mode = (typeof MODES)[number]["id"]

export const OUTCOMES = [
  { id: "advance", label: "Move to next round" },
  { id: "offer", label: "Make an offer" },
  { id: "not_selected", label: "Not selected" },
  { id: "candidate_no_show", label: "Candidate didn't join" },
  { id: "client_no_show", label: "We couldn't make it" },
  { id: "needs_reschedule", label: "Needs another time" },
] as const
export type Outcome = (typeof OUTCOMES)[number]["id"]

export const SLOT_RULES = { minHoursAhead: 3, maxDaysAhead: 60, firstHour: 9, lastHour: 20, max: 3 }

/** "2026-12-08" + "15:30" in IST → ISO UTC. */
export function istToIso(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null
  const t = Date.parse(`${date}T${time}:00+05:30`)
  return Number.isFinite(t) ? new Date(t).toISOString() : null
}

/** Hours and minutes of an ISO time in IST. */
export function istParts(iso: string) {
  const d = new Date(new Date(iso).getTime() + 330 * 60_000)
  return { h: d.getUTCHours(), m: d.getUTCMinutes(), day: d.getUTCDay() }
}

/** Half-hour options from 09:00 to 20:00 for the time picker. */
export function timeOptions(): string[] {
  const out: string[] = []
  for (let h = SLOT_RULES.firstHour; h <= SLOT_RULES.lastHour; h++) {
    for (const m of [0, 30]) {
      if (h === SLOT_RULES.lastHour && m > 0) break
      out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`)
    }
  }
  return out
}

/** Why a time can't be used, in words; null if it's fine. */
export function slotProblem(iso: string, now = Date.now()): string | null {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return "Pick a date and time."
  if (t < now + SLOT_RULES.minHoursAhead * 3600_000) return `Choose a time at least ${SLOT_RULES.minHoursAhead} hours from now, so we can reach the candidate.`
  if (t > now + SLOT_RULES.maxDaysAhead * 86400_000) return "Choose a time within the next 60 days."
  const { h, m } = istParts(iso)
  const mins = h * 60 + m
  if (mins < SLOT_RULES.firstHour * 60 || mins > SLOT_RULES.lastHour * 60) return "Choose a time between 9 am and 8 pm IST."
  return null
}

/** Clean, validated, de-duplicated, sorted slots — or the first problem. */
export function validateSlots(raw: unknown, now = Date.now()): { slots: { start: string }[] } | { error: string } {
  const list = (Array.isArray(raw) ? raw : []).map((s: any) => String(s?.start || "")).filter(Boolean)
  const uniq = [...new Set(list.map((s) => { const t = Date.parse(s); return Number.isFinite(t) ? new Date(t).toISOString() : s }))]
  if (uniq.length > SLOT_RULES.max) return { error: `Give up to ${SLOT_RULES.max} times.` }
  for (const s of uniq) {
    const p = slotProblem(s, now)
    if (p) return { error: p }
  }
  return { slots: uniq.sort().map((start) => ({ start })) }
}

/** Interview lengths a client can choose (minutes). */
export const DURATIONS = [15, 30, 45, 60, 90, 120] as const
export const DEFAULT_DURATION = 45
export function parseDuration(v: unknown): number {
  const n = Math.round(Number(v))
  return (DURATIONS as readonly number[]).includes(n) ? n : DEFAULT_DURATION
}
export const durationLabel = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`)
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })
/** "Mon, 8 Dec, 11:00 am – 11:45 am" (IST). */
export function fmtRange(iso: string, minutes: number = DEFAULT_DURATION) {
  const end = new Date(Date.parse(iso) + minutes * 60_000).toISOString()
  return `${fmtIst(iso)} – ${clock(end)}`
}

export const fmtIst = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })

/** A calendar invite (.ics) for a confirmed interview. */
export function buildIcs(i: { uid: string; start: string; durationMin: number; title: string; description: string; location: string | null; organizerEmail: string }) {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
  const end = new Date(Date.parse(i.start) + i.durationMin * 60_000).toISOString()
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (c) => `\\${c}`)
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GatiHire//Employer portal//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${i.uid}@employer.gatihire.com`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(i.start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(i.title)}`,
    `DESCRIPTION:${esc(i.description)}`,
    i.location ? `LOCATION:${esc(i.location)}` : null,
    `ORGANIZER;CN=GatiHire:mailto:${i.organizerEmail}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Interview in 30 minutes",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean)
  return lines.join("\r\n") + "\r\n"
}
