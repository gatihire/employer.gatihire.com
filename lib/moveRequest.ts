import "server-only"
import { HOLD_REASON_IDS, REJECT_REASON_IDS, type Stage } from "@/lib/stages"
import { MODES, parseDuration, validateSlots } from "@/lib/interview"

const STAGES: Stage[] = ["pending", "interview_r1", "interview_r2", "offer", "rejected", "on_hold", "withdrawn"]

/** Validates a move request body. Returns an error message or the clean input. */
export interface InterviewRequest {
  mode: string
  location: string | null
  interviewer: string | null
  /** The client asked GatiHire to suggest times. */
  suggest: boolean
  /** Video only: GatiHire sets up Google Meet, or the client uses their own link. */
  host: "gatihire" | "own"
  /** Interview length in minutes (From → To). */
  durationMin: number
}

export function parseMove(body: any): { error: string } | { to: Stage; reason: string | null; note: string | null; feedback: string | null; slots: { start: string; end?: string }[]; expected: Stage | null; interview: InterviewRequest | null } {
  const to = String(body?.to || "") as Stage
  if (!STAGES.includes(to) || to === "pending" || to === "withdrawn") return { error: "Choose where to move the candidate." }
  const reason = to === "rejected" || to === "on_hold" ? String(body?.reason || "") : null
  if (to === "rejected" && !REJECT_REASON_IDS.includes(reason || "")) return { error: "Pick a reason for rejecting." }
  if (to === "on_hold" && !HOLD_REASON_IDS.includes(reason || "")) return { error: "Pick a reason for putting them on hold." }
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 500) || null : null
  // How the interview went, when the candidate leaves an interview stage after it took place.
  const feedback = typeof body?.feedback === "string" ? body.feedback.trim().slice(0, 500) || null : null
  if (reason === "other" && !note) return { error: "Add a short note explaining the reason." }
  const isInterview = to === "interview_r1" || to === "interview_r2"
  let slots: { start: string }[] = []
  let interview: InterviewRequest | null = null
  if (isInterview) {
    const iv = body?.interview || {}
    const suggest = iv.suggest === true
    const v = validateSlots(body?.slots)
    if ("error" in v) return { error: v.error }
    slots = v.slots
    if (!suggest && !slots.length) return { error: "Give at least one time, or ask GatiHire to suggest times." }
    const mode = MODES.some((m) => m.id === iv.mode) ? String(iv.mode) : "video"
    interview = {
      mode,
      location: typeof iv.location === "string" ? iv.location.trim().slice(0, 300) || null : null,
      interviewer: typeof iv.interviewer === "string" ? iv.interviewer.trim().slice(0, 120) || null : null,
      suggest,
      host: mode === "video" && iv.host === "own" ? "own" : "gatihire",
      durationMin: parseDuration(iv.durationMin),
    }
    if (interview.host === "own" && !interview.location) return { error: "Add your meeting link, or let GatiHire set up Google Meet." }
  }
  const expected = typeof body?.expected === "string" && STAGES.includes(body.expected) ? (body.expected as Stage) : null
  return { to, reason, note, feedback, slots, expected, interview }
}
