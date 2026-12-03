/**
 * Portal data access. EVERY function takes the viewer's clientId and scopes by
 * it: a share belongs to a client when shortlist_shares.client_id matches, or
 * (older shares) when the job's client_id matches and the share isn't tagged
 * to another client. Someone else's role or candidate is simply "not found".
 */
import "server-only"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { cache, redis } from "@/lib/redis"
import type { ClientCard } from "@/lib/card/client-card"
import { buildClientCardsForJob } from "@/lib/card/client-card-loader"
import {
  type Stage,
  APP_STATUSES_MOVABLE_FROM,
  UNDO_MS,
  applicationStatusFor,
  canMove,
} from "@/lib/stages"

export interface RoleSummary {
  jobId: string
  title: string
  location: string | null
  counts: Record<Stage, number>
  total: number
  lastSharedAt: string
  oldestPendingAt: string | null
}

export interface BoardCandidate {
  id: string // shortlist_share_candidates.id
  candidateId: string
  status: Stage
  sharedAt: string
  viewedAt: string | null
  updatedAt: string | null
  decidedAt: string | null
  decidedBy: string | null
  note: string | null
  reason: string | null
  undoUntil: string | null
  slots: { start: string; end?: string }[]
  card: ClientCard
}

// ── cache version: one bump refreshes every cached view of a client ─────────

async function version(clientId: string): Promise<number> {
  if (!redis) return 0
  try {
    return Number((await redis.get(`emp:${clientId}:ver`)) || 0)
  } catch {
    return 0
  }
}

export async function bumpVersion(clientId: string) {
  if (!redis) return
  try {
    await redis.incr(`emp:${clientId}:ver`)
  } catch {}
}

// ── ownership ───────────────────────────────────────────────────────────────

async function sharesFor(clientId: string, jobId?: string) {
  const { data: jobs, error: jErr } = await supabaseAdmin.from("jobs").select("id").eq("client_id", clientId)
  if (jErr) throw new Error(jErr.message)
  const jobIds = (jobs || []).map((j: any) => String(j.id))
  let q = supabaseAdmin
    .from("shortlist_shares")
    .select("id, job_id, client_id, created_at, jobs:job_id (id, title, city, location, client_id, recruiter_email, account_manager_email)")
    .order("created_at", { ascending: false })
  q = jobIds.length ? q.or(`client_id.eq.${clientId},job_id.in.(${jobIds.join(",")})`) : q.eq("client_id", clientId)
  if (jobId) q = q.eq("job_id", jobId)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return (data || []).filter((s: any) => !s.client_id || String(s.client_id) === clientId)
}

const one = (v: any) => (Array.isArray(v) ? v[0] : v)

// ── home ────────────────────────────────────────────────────────────────────

const ZERO: Record<Stage, number> = { pending: 0, on_hold: 0, interview_r1: 0, interview_r2: 0, offer: 0, rejected: 0, withdrawn: 0 }

export async function listRoles(clientId: string): Promise<RoleSummary[]> {
  const key = `emp:${clientId}:v${await version(clientId)}:roles`
  const hit = await cache.get<RoleSummary[]>(key)
  if (hit) return hit

  const shares = await sharesFor(clientId)
  if (!shares.length) return []
  const { data: rows, error } = await supabaseAdmin
    .from("shortlist_share_candidates")
    .select("share_id, candidate_id, status, created_at")
    .in("share_id", shares.map((s: any) => s.id))
    .order("created_at", { ascending: false })
  if (error) throw new Error(error.message)

  const shareById = new Map(shares.map((s: any) => [String(s.id), s]))
  const byJob = new Map<string, RoleSummary>()
  const seen = new Set<string>()
  for (const r of rows || []) {
    const share: any = shareById.get(String(r.share_id))
    const job = share && one(share.jobs)
    if (!job) continue
    const jobId = String(job.id)
    if (seen.has(`${jobId}:${r.candidate_id}`)) continue
    seen.add(`${jobId}:${r.candidate_id}`)
    if (!byJob.has(jobId)) {
      byJob.set(jobId, { jobId, title: String(job.title || "Role").trim(), location: job.city || job.location || null, counts: { ...ZERO }, total: 0, lastSharedAt: share.created_at, oldestPendingAt: null })
    }
    const role = byJob.get(jobId)!
    const st = (r.status || "pending") as Stage
    role.counts[st] = (role.counts[st] || 0) + 1
    role.total++
    if (share.created_at > role.lastSharedAt) role.lastSharedAt = share.created_at
    if (st === "pending" && (!role.oldestPendingAt || r.created_at < role.oldestPendingAt)) role.oldestPendingAt = r.created_at
  }
  const roles = [...byJob.values()].sort((a, b) => b.counts.pending - a.counts.pending || b.lastSharedAt.localeCompare(a.lastSharedAt))
  await cache.set(key, roles, 60)
  return roles
}

// ── one role ────────────────────────────────────────────────────────────────

export async function getBoard(clientId: string, jobId: string) {
  const key = `emp:${clientId}:v${await version(clientId)}:board:${jobId}`
  const hit = await cache.get<{ jobId: string; title: string; location: string | null; candidates: BoardCandidate[] }>(key)
  if (hit) return hit

  const shares = await sharesFor(clientId, jobId)
  if (!shares.length) return null
  const job = one(shares[0].jobs)

  const { data: rows, error } = await supabaseAdmin
    .from("shortlist_share_candidates")
    .select("id, share_id, candidate_id, status, created_at, viewed_at, client_updated_at, decided_at, decided_by, decision_note, pass_reason_code, undo_until, client_card, hr_note")
    .in("share_id", shares.map((s: any) => s.id))
    .order("created_at", { ascending: false })
  if (error) throw new Error(error.message)

  const latest = new Map<string, any>()
  for (const r of rows || []) if (!latest.has(String(r.candidate_id))) latest.set(String(r.candidate_id), r)
  const list = [...latest.values()]

  // Shares made before cards existed: build now (not saved).
  const missing = list.filter((r) => !r.client_card)
  const built = missing.length
    ? await buildClientCardsForJob(jobId, missing.map((r) => String(r.candidate_id)), Object.fromEntries(missing.map((r) => [String(r.candidate_id), r.hr_note])))
    : new Map()

  const ids = list.map((r) => r.id)
  const { data: interviews } = ids.length
    ? await supabaseAdmin.from("client_interviews").select("share_candidate_id, proposed_slots, created_at").in("share_candidate_id", ids).order("created_at", { ascending: false })
    : { data: [] as any[] }
  const slotsBy = new Map<string, any[]>()
  for (const i of interviews || []) if (!slotsBy.has(i.share_candidate_id)) slotsBy.set(i.share_candidate_id, Array.isArray(i.proposed_slots) ? i.proposed_slots : [])

  const candidates: BoardCandidate[] = []
  for (const r of list) {
    const card: ClientCard | undefined = r.client_card || built.get(String(r.candidate_id))?.card
    if (!card) continue
    candidates.push({
      id: String(r.id),
      candidateId: String(r.candidate_id),
      status: (r.status || "pending") as Stage,
      sharedAt: r.created_at,
      viewedAt: r.viewed_at,
      updatedAt: r.client_updated_at,
      decidedAt: r.decided_at,
      decidedBy: r.decided_by,
      note: r.decision_note,
      reason: r.pass_reason_code,
      undoUntil: r.undo_until,
      slots: slotsBy.get(String(r.id)) || [],
      card,
    })
  }
  const verdictRank: Record<string, number> = { strong_fit: 0, good_fit: 1, possible_fit: 2, not_fit: 3 }
  candidates.sort(
    (a, b) =>
      (verdictRank[a.card.call.verdict || ""] ?? 4) - (verdictRank[b.card.call.verdict || ""] ?? 4) ||
      (b.card.resume_fit.score ?? 0) - (a.card.resume_fit.score ?? 0)
  )
  const result = { jobId, title: String(job?.title || "Role").trim(), location: job?.city || job?.location || null, candidates }
  await cache.set(key, result, 60)
  return result
}

/** The share row, only if it belongs to this client. */
export async function getOwned(clientId: string, shareCandidateId: string) {
  const { data: row } = await supabaseAdmin
    .from("shortlist_share_candidates")
    .select("id, share_id, application_id, candidate_id, name, status, previous_status, undo_until, decided_by, viewed_at, shortlist_shares:share_id (id, job_id, client_id, jobs:job_id (id, title, client_id, recruiter_email, account_manager_email))")
    .eq("id", shareCandidateId)
    .maybeSingle()
  if (!row) return null
  const share: any = one((row as any).shortlist_shares)
  const job: any = share && one(share.jobs)
  const owner = share?.client_id ? String(share.client_id) : job?.client_id ? String(job.client_id) : null
  if (owner !== clientId) return null
  return { row: row as any, share, job }
}

// ── events ──────────────────────────────────────────────────────────────────

export async function logEvent(input: { clientId: string; contactId?: string | null; actorEmail?: string | null; type: string; shareCandidateId?: string | null; shareId?: string | null; meta?: Record<string, unknown> }) {
  await supabaseAdmin.from("client_events").insert({
    client_id: input.clientId,
    contact_id: input.contactId ?? null,
    actor_email: input.actorEmail ?? null,
    type: input.type,
    share_candidate_id: input.shareCandidateId ?? null,
    share_id: input.shareId ?? null,
    meta: input.meta ?? {},
  })
}

// ── moves ───────────────────────────────────────────────────────────────────

export type MoveInput = {
  to: Stage
  reason?: string | null
  note?: string | null
  slots?: { start: string; end?: string }[]
}

export type MoveResult =
  | { ok: true; status: Stage; undoUntil: string; appFrom: string | null; appTo: string | null; interviewId: string | null }
  | { ok: false; code: 404 | 409 | 400; error: string; status?: Stage }

export async function moveCandidate(
  viewer: { clientId: string; contactId: string; name: string; email: string },
  shareCandidateId: string,
  input: MoveInput,
  expected?: Stage | null
): Promise<MoveResult> {
  const owned = await getOwned(viewer.clientId, shareCandidateId)
  if (!owned) return { ok: false, code: 404, error: "This candidate isn't shared with you." }
  const { row, share } = owned
  const from = (row.status || "pending") as Stage
  if (from === "withdrawn") return { ok: false, code: 409, error: "GatiHire has withdrawn this candidate — they're no longer available.", status: from }
  if (expected && expected !== from) {
    return { ok: false, code: 409, error: `${row.decided_by || "Someone on your team"} already moved this candidate to ${from.replace("_", " ")}. Refresh to see it.`, status: from }
  }
  if (!canMove(from, input.to)) return { ok: false, code: 400, error: "That move isn't available for this candidate.", status: from }

  const now = new Date()
  const undoUntil = new Date(now.getTime() + UNDO_MS).toISOString()
  const { data: updated, error } = await supabaseAdmin
    .from("shortlist_share_candidates")
    .update({
      status: input.to,
      previous_status: from,
      undo_until: undoUntil,
      decided_at: now.toISOString(),
      decided_by: viewer.name || viewer.email,
      decided_by_contact_id: viewer.contactId,
      decision_note: input.note || null,
      pass_reason_code: input.to === "rejected" ? input.reason || "other" : null,
    })
    .eq("id", row.id)
    .eq("status", from) // optimistic concurrency
    .select("id")
    .maybeSingle()
  if (error) return { ok: false, code: 400, error: "Couldn't save that change. Try again." }
  if (!updated) return { ok: false, code: 409, error: "Someone just updated this candidate. Refresh to see it." }

  // Keep the admin pipeline in step, forward only.
  let appFrom: string | null = null
  let appTo: string | null = null
  const target = applicationStatusFor(input.to)
  if (row.application_id && target) {
    const { data: app } = await supabaseAdmin.from("applications").select("status").eq("id", row.application_id).maybeSingle()
    if (app && (APP_STATUSES_MOVABLE_FROM[target] || []).includes(String(app.status))) {
      const { error: aErr } = await supabaseAdmin.from("applications").update({ status: target }).eq("id", row.application_id).eq("status", app.status)
      if (!aErr) {
        appFrom = String(app.status)
        appTo = target
      }
    }
  }

  // Preferred interview slots.
  let interviewId: string | null = null
  if ((input.to === "interview_r1" || input.to === "interview_r2") && input.slots?.length) {
    const { data: iv } = await supabaseAdmin
      .from("client_interviews")
      .insert({
        share_candidate_id: row.id,
        client_id: viewer.clientId,
        round: input.to === "interview_r2" ? 2 : 1,
        proposed_slots: input.slots,
        note: input.note || null,
        status: "needs_scheduling",
        created_by: viewer.email,
      })
      .select("id")
      .single()
    interviewId = iv?.id ?? null
  }

  await logEvent({
    clientId: viewer.clientId,
    contactId: viewer.contactId,
    actorEmail: viewer.email,
    type: `moved:${input.to}`,
    shareCandidateId: row.id,
    shareId: share?.id,
    meta: { from, to: input.to, reason: input.reason ?? null, note: input.note ?? null, slots: input.slots ?? [], appFrom, appTo, interviewId },
  }).catch(() => {})
  await bumpVersion(viewer.clientId)
  return { ok: true, status: input.to, undoUntil, appFrom, appTo, interviewId }
}

/** Reverts the last move within 10 minutes, including the admin stage and any slots it created. */
export async function undoMove(viewer: { clientId: string; contactId: string; email: string }, shareCandidateId: string) {
  const owned = await getOwned(viewer.clientId, shareCandidateId)
  if (!owned) return { ok: false as const, code: 404, error: "This candidate isn't shared with you." }
  const { row, share } = owned
  if (!row.previous_status || !row.undo_until || new Date(row.undo_until).getTime() < Date.now()) {
    return { ok: false as const, code: 409, error: "The 10-minute undo window has passed." }
  }
  const { data: ev } = await supabaseAdmin
    .from("client_events")
    .select("meta")
    .eq("share_candidate_id", row.id)
    .like("type", "moved:%")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()
  const meta: any = ev?.meta || {}

  const { data: reverted } = await supabaseAdmin
    .from("shortlist_share_candidates")
    .update({ status: row.previous_status, previous_status: null, undo_until: null, pass_reason_code: null, decision_note: null })
    .eq("id", row.id)
    .eq("status", row.status)
    .select("id")
    .maybeSingle()
  if (!reverted) return { ok: false as const, code: 409, error: "This candidate changed again. Refresh to see it." }

  if (row.application_id && meta.appFrom && meta.appTo) {
    await supabaseAdmin.from("applications").update({ status: meta.appFrom }).eq("id", row.application_id).eq("status", meta.appTo)
  }
  if (meta.interviewId) await supabaseAdmin.from("client_interviews").update({ status: "cancelled" }).eq("id", meta.interviewId)

  await logEvent({ clientId: viewer.clientId, contactId: viewer.contactId, actorEmail: viewer.email, type: "undo", shareCandidateId: row.id, shareId: share?.id, meta: { restored: row.previous_status, undid: row.status } }).catch(() => {})
  await bumpVersion(viewer.clientId)
  return { ok: true as const, status: row.previous_status as Stage }
}
