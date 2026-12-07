/**
 * The client's own status for a role (7 Dec): active, paused (with a reason)
 * or filled (with how many they hired), plus headcount. Stored in
 * client_role_state; GatiHire HR is told and decides what to do with the job.
 */
export type RoleStateKind = "active" | "paused" | "filled"
export type RoleState = { state: RoleStateKind; reason: string | null; headcount: number | null; hired: number | null; updatedAt: string | null }

export const PAUSE_REASONS = [
  { id: "on_hold", label: "Hiring on hold" },
  { id: "budget", label: "Budget not approved" },
  { id: "internal", label: "Filling internally" },
  { id: "enough", label: "Enough candidates for now" },
  { id: "other", label: "Other" },
] as const

export const DEFAULT_STATE: RoleState = { state: "active", reason: null, headcount: null, hired: null, updatedAt: null }

export function parseRoleState(body: any): { ok: true; value: Omit<RoleState, "updatedAt"> } | { ok: false; error: string } {
  const state = String(body?.state || "")
  if (!["active", "paused", "filled"].includes(state)) return { ok: false, error: "Choose active, paused or filled." }
  const int = (v: unknown) => (v === null || v === undefined || v === "" ? null : Math.round(Number(v)))
  const headcount = int(body?.headcount), hired = int(body?.hired)
  if (headcount !== null && (!Number.isFinite(headcount) || headcount < 1 || headcount > 500)) return { ok: false, error: "Headcount should be between 1 and 500." }
  if (hired !== null && (!Number.isFinite(hired) || hired < 0 || hired > 500)) return { ok: false, error: "Hired should be between 0 and 500." }
  let reason = String(body?.reason || "").trim().slice(0, 200) || null
  if (state === "paused" && !reason) return { ok: false, error: "Tell us why it's paused." }
  if (state !== "paused") reason = state === "filled" ? reason : null
  return { ok: true, value: { state: state as RoleStateKind, reason, headcount, hired: state === "filled" ? hired ?? headcount ?? 1 : hired } }
}

export function stateLabel(s: RoleState) {
  if (s.state === "paused") return `Paused${s.reason ? ` · ${PAUSE_REASONS.find((r) => r.id === s.reason)?.label?.toLowerCase() || s.reason}` : ""}`
  if (s.state === "filled") return `Filled${s.hired ? ` · ${s.hired} hired` : ""}`
  return s.headcount ? `Active · hiring ${s.headcount}` : "Active"
}
