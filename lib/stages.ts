/**
 * The client's board. Stored in shortlist_share_candidates.status.
 * Pure (no server imports) so client components can use it too.
 */
export type Stage = "pending" | "interview_r1" | "interview_r2" | "offer" | "rejected" | "on_hold" | "withdrawn"

/** Kanban columns, in order. on_hold and withdrawn live in "Shortlisted". */
export const COLUMNS: { id: string; label: string; stages: Stage[] }[] = [
  { id: "shortlisted", label: "Shortlisted", stages: ["pending", "on_hold", "withdrawn"] },
  { id: "interview_r1", label: "Interview R1", stages: ["interview_r1"] },
  { id: "interview_r2", label: "Interview R2", stages: ["interview_r2"] },
  { id: "offer", label: "Offer", stages: ["offer"] },
  { id: "rejected", label: "Rejected", stages: ["rejected"] },
]

export const STAGE_LABEL: Record<Stage, string> = {
  pending: "To review",
  on_hold: "On hold",
  interview_r1: "Interview R1",
  interview_r2: "Interview R2",
  offer: "Offer",
  rejected: "Rejected",
  withdrawn: "No longer available",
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
