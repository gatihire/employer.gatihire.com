/**
 * Team & access rules for client contacts. Pure parts are exported for tests.
 *
 * - Any contact can give anyone access straight away (decided 6 Dec);
 *   GatiHire HR gets a note so they know who was added.
 * - You can remove others, never yourself, and never the last person.
 */

export const domainOf = (email: string) => email.trim().toLowerCase().split("@")[1] || ""
export const isEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.trim())

export function removeProblem(i: { selfId: string; targetId: string; activeCount: number }): string | null {
  if (i.selfId === i.targetId) return "You can't remove yourself. Ask a colleague or GatiHire."
  if (i.activeCount <= 1) return "At least one person needs access."
  return null
}

export function cleanName(s: unknown) {
  return String(s || "").replace(/\s+/g, " ").trim().slice(0, 80)
}
