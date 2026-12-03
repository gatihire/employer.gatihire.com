import "server-only"
import { REJECT_REASON_IDS, type Stage } from "@/lib/stages"

const STAGES: Stage[] = ["pending", "interview_r1", "interview_r2", "offer", "rejected", "on_hold", "withdrawn"]

/** Validates a move request body. Returns an error message or the clean input. */
export function parseMove(body: any): { error: string } | { to: Stage; reason: string | null; note: string | null; slots: { start: string; end?: string }[]; expected: Stage | null } {
  const to = String(body?.to || "") as Stage
  if (!STAGES.includes(to) || to === "pending" || to === "withdrawn") return { error: "Choose where to move the candidate." }
  const reason = to === "rejected" ? String(body?.reason || "") : null
  if (to === "rejected" && !REJECT_REASON_IDS.includes(reason || "")) return { error: "Pick a reason for rejecting." }
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 500) || null : null
  const now = Date.now()
  const slots = (Array.isArray(body?.slots) ? body.slots : [])
    .map((s: any) => ({ start: String(s?.start || ""), end: s?.end ? String(s.end) : undefined }))
    .filter((s: any) => {
      const t = Date.parse(s.start)
      // Future, within 60 days.
      return Number.isFinite(t) && t > now && t < now + 60 * 86400_000
    })
    .slice(0, 5)
  const expected = typeof body?.expected === "string" && STAGES.includes(body.expected) ? (body.expected as Stage) : null
  return { to, reason, note, slots, expected }
}
