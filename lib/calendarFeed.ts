import crypto from "crypto"

/**
 * Private calendar feed per contact (7 Dec). The token is bound to the
 * contact's session_version, so "Sign out on all devices" or losing access
 * turns the feed off.
 */
function key() {
  const s = process.env.PORTAL_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || ""
  if (!s) throw new Error("PORTAL_SECRET is not set")
  return crypto.createHash("sha256").update(`gh-partners-v1:calendar:${s}`).digest()
}

export function feedToken(contactId: string, version: number) {
  const sig = crypto.createHmac("sha256", key()).update(`${contactId}:${version}`).digest("base64url").slice(0, 32)
  return `${contactId}.${version}.${sig}`
}

export function parseFeedToken(t: string): { contactId: string; version: number } | null {
  const m = String(t || "").replace(/\.ics$/, "").match(/^([0-9a-f-]{36})\.(\d+)\.([A-Za-z0-9_-]{32})$/i)
  if (!m) return null
  const expect = feedToken(m[1], Number(m[2])).split(".")[2]
  const a = Buffer.from(m[3]), b = Buffer.from(expect)
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? { contactId: m[1], version: Number(m[2]) } : null
}

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (c) => `\\${c}`)

export function buildFeed(name: string, events: { uid: string; start: string; durationMin: number; title: string; description: string; location: string | null }[]) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GatiHire//Employer portal//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${esc(name)}`, "X-WR-TIMEZONE:Asia/Kolkata", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"]
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:${e.uid}@employer.gatihire.com`, `DTSTAMP:${stamp(new Date().toISOString())}`, `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(new Date(Date.parse(e.start) + e.durationMin * 60_000).toISOString())}`, `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(e.description)}`)
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`)
    lines.push("BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", "DESCRIPTION:Interview in 30 minutes", "END:VALARM", "END:VEVENT")
  }
  lines.push("END:VCALENDAR")
  return lines.join("\r\n") + "\r\n"
}
