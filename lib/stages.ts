/**
 * The client's board. Stored in shortlist_share_candidates.status.
 * Pure (no server imports) so client components can use it too.
 */
export type Stage = "pending" | "interview_r1" | "interview_r2" | "offer" | "rejected" | "on_hold" | "withdrawn"

/**
 * Plain-language stages. "R1/R2" never appears in the client UI.
 * on_hold and withdrawn sit with "To review" on the board.
 */
export const COLUMNS: { id: string; label: string; help: string; stages: Stage[] }[] = [
  { id: "shortlisted", label: "To review", help: "Shared by GatiHire. Decide: interview, hold, or not a fit.", stages: ["pending", "on_hold", "withdrawn"] },
  { id: "interview_r1", label: "First interview", help: "The candidate picks one of your times. Everyone gets a calendar invite.", stages: ["interview_r1"] },
  { id: "interview_r2", label: "Second interview", help: "The candidate picks one of your times. Everyone gets a calendar invite.", stages: ["interview_r2"] },
  { id: "offer", label: "Offer", help: "Tell us once they accept or decline.", stages: ["offer"] },
  { id: "rejected", label: "Not selected", help: "Your reasons help us send better candidates.", stages: ["rejected"] },
]

export const STAGE_LABEL: Record<Stage, string> = {
  pending: "To review",
  on_hold: "On hold",
  interview_r1: "First interview",
  interview_r2: "Second interview",
  offer: "Offer",
  rejected: "Not selected",
  withdrawn: "No longer available",
}

/** The verb on a button that moves a candidate into a stage. */
export const MOVE_VERB: Record<Stage, string> = {
  pending: "Back to review",
  on_hold: "Hold",
  interview_r1: "Interview",
  interview_r2: "Second interview",
  offer: "Make offer",
  rejected: "Not a fit",
  withdrawn: "Withdraw",
}

/** Where a client may move a candidate from each stage. */
export const ALLOWED_MOVES: Record<Stage, Stage[]> = {
  pending: ["interview_r1", "rejected", "on_hold"],
  on_hold: ["interview_r1", "rejected"],
  interview_r1: ["interview_r2", "offer", "rejected"],
  interview_r2: ["offer", "rejected"],
  offer: ["rejected"],
  rejected: [],
  withdrawn: [],
}

export function canMove(from: Stage, to: Stage): boolean {
  return (ALLOWED_MOVES[from] || []).includes(to)
}

export const REJECT_REASONS = [
  { id: "salary_expectation", label: "Salary expectation" },
  { id: "experience_gap", label: "Experience gap" },
  { id: "skill_gap", label: "Skill gap" },
  { id: "location", label: "Location" },
  { id: "notice_period", label: "Notice period" },
  { id: "culture_fit", label: "Culture fit" },
  { id: "position_filled", label: "Position filled" },
  { id: "other", label: "Other" },
] as const
export type RejectReason = (typeof REJECT_REASONS)[number]["id"]

/** Why a client parks a candidate (mandatory, like reject reasons). */
export const HOLD_REASONS = [
  { id: "comparing", label: "Comparing with other candidates" },
  { id: "internal_approval", label: "Waiting on internal approval" },
  { id: "role_paused", label: "Role paused / budget" },
  { id: "see_more", label: "Want to see more candidates first" },
  { id: "other", label: "Other" },
] as const
export const HOLD_REASON_IDS = HOLD_REASONS.map((r) => r.id) as readonly string[]
export const REJECT_REASON_IDS = REJECT_REASONS.map((r) => r.id) as readonly string[]

/** The admin pipeline stage each client stage implies. */
export function applicationStatusFor(stage: Stage): string | null {
  if (stage === "interview_r1" || stage === "interview_r2") return "interview"
  if (stage === "offer") return "offer"
  if (stage === "rejected") return "rejected"
  return null
}

/** Admin stages a client decision may move an application forward from. */
export const APP_STATUSES_MOVABLE_FROM: Record<string, string[]> = {
  interview: ["shortlist", "client_review"],
  offer: ["shortlist", "client_review", "interview"],
  rejected: ["shortlist", "client_review", "interview", "offer"],
}

export const UNDO_MS = 10 * 60 * 1000

/** The interview outcome implied by where the client moves a candidate after an interview took place. */
export function afterInterviewOutcome(to: Stage): "advance" | "offer" | "not_selected" | null {
  return to === "interview_r2" ? "advance" : to === "offer" ? "offer" : to === "rejected" ? "not_selected" : null
}
