/**
 * Team & access rules for client contacts. Pure parts are exported for tests.
 *
 * - A colleague on the same company email domain gets access straight away.
 * - Anyone else (Gmail, another domain) becomes a request that GatiHire HR
 *   approves in admin, so a shared inbox can't add outsiders.
 * - You can remove others, never yourself, and never the last person.
 */

const PUBLIC_MAIL = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.in", "outlook.com", "hotmail.com", "live.com", "icloud.com",
  "rediffmail.com", "proton.me", "protonmail.com", "aol.com", "zoho.com", "ymail.com", "msn.com",
])

export const domainOf = (email: string) => email.trim().toLowerCase().split("@")[1] || ""
export const isEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.trim())

/** "instant" (add now) or "request" (HR approves). */
export function inviteMode(inviterEmail: string, inviteeEmail: string): "instant" | "request" {
  const a = domainOf(inviterEmail), b = domainOf(inviteeEmail)
  if (!a || !b || PUBLIC_MAIL.has(a) || PUBLIC_MAIL.has(b)) return "request"
  return a === b ? "instant" : "request"
}

export function removeProblem(i: { selfId: string; targetId: string; activeCount: number }): string | null {
  if (i.selfId === i.targetId) return "You can't remove yourself. Ask a colleague or GatiHire."
  if (i.activeCount <= 1) return "At least one person needs access."
  return null
}

export function cleanName(s: unknown) {
  return String(s || "").replace(/\s+/g, " ").trim().slice(0, 80)
}
