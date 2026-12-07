/**
 * Portal data access. EVERY function takes the viewer's clientId and scopes by
 * it: a share belongs to a client when shortlist_shares.client_id matches, or
 * (older shares) when the job's client_id matches and the share isn't tagged
 * to another client. Someone else's role or candidate is simply "not found".
 */
import { tidyPlace, tidyTitle } from "@/lib/tidy"
import "server-only"
import { flagInvites, pingEvent } from "@/lib/adminSync"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { cache, redis } from "@/lib/redis"
import type { ClientCard } from "@/lib/card/client-card"
import { summarize, type CardSummary } from "@/lib/summary"
import { buildClientCardsForJob } from "@/lib/card/client-card-loader"
import {
  type Stage,
  APP_STATUSES_MOVABLE_FROM,
  UNDO_MS,
  applicationStatusFor,
  canMove,
  afterInterviewOutcome,
} from "@/lib/stages"

export interface RoleSummary {
  jobId: string
  title: string
  location: string | null
  counts: Record<Stage, number>
  total: number
  lastSharedAt: string
  oldestPendingAt: string | null
  /** Shared after this contact last opened the role (or never opened). */
  newSinceVisit: number
  lastSeenAt: string | null
}

export interface InterviewState {
  id?: string
  status: string
  round: number
  chosen_slot: { start: string } | null
  proposed_slots: { start: string }[]
  offered_slots?: { start: string }[]
  outcome?: string | null
  reschedule_by?: string | null
  offered_by?: string | null
  candidate_response?: string | null
  candidate_notified_at?: string | null
  escalated_at?: string | null
  candidate_rsvp?: string | null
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
  cardBuiltAt: string | null
  hrNote: string | null
  interview: InterviewState | null
  /** Set once the client tells us about an offer. */
  offerResponse?: "accepted" | "declined" | null
  joiningDate?: string | null
  summary: CardSummary
}

export interface BoardData {
  jobId: string
  title: string
  location: string | null
  lastSeenAt: string | null
  candidates: BoardCandidate[]
}

// ── cache version: one bump refreshes every cached view of a client ─────────

export async function bumpVersion(clientId: string) {
  if (!redis) return
  try {
    await redis.incr(`emp:${clientId}:ver`)
  } catch {}
}

/**
 * Read-through cache tied to the client's version, in ONE Redis round-trip:
 * MGET the version and the entry together; the entry is valid only if it was
 * written at the current version. Redis down → load directly.
 */
async function versioned<T>(clientId: string, key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const verKey = `emp:${clientId}:ver`
  const fullKey = `emp:${clientId}:${key}`
  let ver = 0
  if (redis) {
    try {
      const [v, hit] = (await redis.mget(verKey, fullKey)) as [number | null, { v: number; d: T } | null]
      ver = Number(v || 0)
      if (hit && hit.v === ver) return hit.d
    } catch {}
  }
  const data = await load()
  if (redis) {
    try {
      await redis.set(fullKey, { v: ver, d: data }, { ex: ttl })
    } catch {}
  }
  return data
}

async function dropKey(clientId: string, key: string) {
  if (!redis) return
  try {
    await redis.del(`emp:${clientId}:${key}`)
  } catch {}
}

const one = (v: any) => (Array.isArray(v) ? v[0] : v)

// ── home ────────────────────────────────────────────────────────────────────

/** One database round-trip (public.portal_roles). Cached per contact for 60 s. */
export async function listRoles(clientId: string, contactId: string): Promise<RoleSummary[]> {
  return versioned(clientId, `roles:${contactId}`, 60, () => loadRoles(clientId, contactId))
}

async function loadRoles(clientId: string, contactId: string): Promise<RoleSummary[]> {
  const { data, error } = await supabaseAdmin.rpc("portal_roles", { p_client: clientId, p_contact: contactId })
  if (error) throw new Error(error.message)
  const roles: RoleSummary[] = (data || []).map((r: any) => ({
    jobId: r.job_id,
    title: tidyTitle(r.title) || "Role",
    location: tidyPlace(r.location),
    counts: { pending: r.pending, on_hold: r.on_hold, interview_r1: r.interview_r1, interview_r2: r.interview_r2, offer: r.offer, rejected: r.rejected, withdrawn: r.withdrawn },
    total: r.total,
    lastSharedAt: r.last_shared_at,
    oldestPendingAt: r.oldest_pending_at,
    newSinceVisit: r.new_since_visit,
    lastSeenAt: r.last_seen_at,
  }))
  // Waiting on you first (oldest wait first), then most recently shared.
  roles.sort(
    (a, b) =>
      (b.counts.pending > 0 ? 1 : 0) - (a.counts.pending > 0 ? 1 : 0) ||
      (a.oldestPendingAt || "9").localeCompare(b.oldestPendingAt || "9") ||
      b.lastSharedAt.localeCompare(a.lastSharedAt)
  )
  return roles
}

export interface ActivityItem {
  type: string
  at: string
  who: string
  candidate: string
  jobId: string | null
  jobTitle: string | null
  reason: string | null
}

/** The client team's last actions, for the Home activity strip. */
export async function recentActivity(clientId: string, limit = 8): Promise<ActivityItem[]> {
  return versioned(clientId, "activity", 60, () => loadActivity(clientId, limit))
}

async function loadActivity(clientId: string, limit: number): Promise<ActivityItem[]> {
  const { data } = await supabaseAdmin
    .from("client_events")
    .select("type, created_at, actor_email, meta, client_contacts:contact_id (name), shortlist_share_candidates:share_candidate_id (name, shortlist_shares:share_id (job_id, jobs:job_id (title)))")
    .eq("client_id", clientId)
    .or("type.like.moved:%,type.eq.undo")
    .order("created_at", { ascending: false })
    .limit(limit)
  const rows: ActivityItem[] = (data || []).map((e: any) => {
    const sc = one(e.shortlist_share_candidates)
    const share = sc && one(sc.shortlist_shares)
    const job = share && one(share.jobs)
    return {
      type: String(e.type),
      at: e.created_at,
      who: one(e.client_contacts)?.name || e.actor_email || "Your team",
      candidate: sc?.name || "a candidate",
      jobId: share?.job_id || null,
      jobTitle: job?.title ? String(job.title).trim() : null,
      reason: e.meta?.reason || null,
    }
  })
  return rows
}

// ── one role ────────────────────────────────────────────────────────────────

/**
 * One round-trip (public.portal_board): slim rows, no transcripts. Shares made
 * before cards existed get their card built once and saved back.
 */
export async function getBoard(clientId: string, jobId: string, contactId: string): Promise<BoardData | null> {
  const [base, seen] = await Promise.all([
    versioned(clientId, `board:${jobId}`, 60, () => loadBoard(clientId, jobId)),
    supabaseAdmin.from("client_role_views").select("last_seen_at").eq("contact_id", contactId).eq("job_id", jobId).maybeSingle(),
  ])
  if (!base) return null
  return { ...base, lastSeenAt: seen.data?.last_seen_at ?? null }
}

async function loadBoard(clientId: string, jobId: string): Promise<Omit<BoardData, "lastSeenAt"> | null> {
  {
    const [{ data: rows, error }, { data: job }] = await Promise.all([
      supabaseAdmin.rpc("portal_board", { p_client: clientId, p_job: jobId }),
      supabaseAdmin.from("jobs").select("title, city, location").eq("id", jobId).maybeSingle(),
    ])
    if (error) throw new Error(error.message)
    if (!rows || !rows.length) return null

    const missing = (rows as any[]).filter((r) => !r.summary)
    if (missing.length) {
      const built = await buildClientCardsForJob(
        jobId,
        missing.map((r) => String(r.candidate_id)),
        Object.fromEntries(missing.map((r) => [String(r.candidate_id), r.hr_note]))
      )
      const now = new Date().toISOString()
      for (const r of missing) {
        const card = built.get(String(r.candidate_id))?.card
        if (!card) continue
        r.summary = summarize(card)
        r.card_built_at = now
        // Save back: the next read is one fast query.
        void supabaseAdmin
          .from("shortlist_share_candidates")
          .update({ client_card: card, card_built_at: now })
          .eq("id", r.id)
          .is("client_card", null)
          .then(() => {}, () => {})
      }
    }

    // Latest live interview per candidate (with offered times and outcome) and offer answers.
    const ids = (rows as any[]).map((r) => String(r.id))
    const [{ data: ivs }, { data: offers }] = await Promise.all([
      supabaseAdmin
        .from("client_interviews")
        .select("id, share_candidate_id, round, status, chosen_slot, proposed_slots, offered_slots, outcome, reschedule_by, offered_by, candidate_response, candidate_notified_at, escalated_at, candidate_rsvp, created_at")
        .in("share_candidate_id", ids)
        .neq("status", "cancelled")
        .order("created_at", { ascending: false }),
      supabaseAdmin.from("shortlist_share_candidates").select("id, offer_response, joining_date").in("id", ids).not("offer_response", "is", null),
    ])
    const ivBy = new Map<string, InterviewState>()
    for (const x of (ivs || []) as any[]) {
      if (ivBy.has(x.share_candidate_id)) continue
      ivBy.set(x.share_candidate_id, { id: x.id, status: x.status, round: Number(x.round || 1), chosen_slot: x.chosen_slot || null, proposed_slots: x.proposed_slots || [], offered_slots: x.offered_slots || [], outcome: x.outcome || null, reschedule_by: x.reschedule_by || null })
    }
    const offerBy = new Map(((offers || []) as any[]).map((o) => [String(o.id), o]))

    const verdictRank: Record<string, number> = { strong_fit: 0, good_fit: 1, possible_fit: 2, not_fit: 3 }
    const candidates: BoardCandidate[] = (rows as any[])
      .filter((r) => r.summary)
      .map((r) => ({
        id: String(r.id),
        candidateId: String(r.candidate_id),
        status: (r.status || "pending") as Stage,
        sharedAt: r.shared_at,
        viewedAt: r.viewed_at,
        updatedAt: r.updated_at,
        decidedAt: r.decided_at,
        decidedBy: r.decided_by,
        note: r.note,
        reason: r.reason,
        undoUntil: r.undo_until,
        cardBuiltAt: r.card_built_at,
        hrNote: r.hr_note,
        interview: ivBy.get(String(r.id)) || r.interview || null,
        offerResponse: offerBy.get(String(r.id))?.offer_response ?? null,
        joiningDate: offerBy.get(String(r.id))?.joining_date ?? null,
        summary: r.summary as CardSummary,
      }))
      .sort(
        (a, b) =>
          (verdictRank[a.summary.verdict || ""] ?? 4) - (verdictRank[b.summary.verdict || ""] ?? 4) ||
          (b.summary.resume_score ?? 0) - (a.summary.resume_score ?? 0)
      )
    return { jobId, title: tidyTitle(job?.title) || "Role", location: tidyPlace(job?.city || job?.location), candidates }
  }
}

/** Records that this contact opened the role (drives "New since your last visit"). */
export async function markRoleSeen(contactId: string, jobId: string, clientId: string) {
  await supabaseAdmin.from("client_role_views").upsert({ contact_id: contactId, job_id: jobId, last_seen_at: new Date().toISOString() })
  // Only this contact's Home counts change; don't invalidate the whole client.
  await dropKey(clientId, `roles:${contactId}`)
}

/**
 * The full card for the profile panel. Cached with its owning client so a
 * repeat open needs no database call; the owner is checked on every read.
 * Admin's "Notify client of update" deletes `emp:card:{id}` after rebuilding.
 */
export async function getCandidateCard(clientId: string, shareCandidateId: string): Promise<ClientCard | null> {
  const key = `emp:card:${shareCandidateId}`
  const hit = await cache.get<{ clientId: string; card: ClientCard }>(key)
  if (hit) return hit.clientId === clientId ? hit.card : null
  const owned = await getOwned(clientId, shareCandidateId, true)
  if (!owned) return null
  let card = owned.row.client_card as ClientCard | null
  if (!card) {
    const built = await buildClientCardsForJob(owned.share.job_id, [String(owned.row.candidate_id)], { [String(owned.row.candidate_id)]: owned.row.hr_note })
    card = built.get(String(owned.row.candidate_id))?.card || null
  }
  if (card) await cache.set(key, { clientId, card }, 600)
  return card
}

/** The share row, only if it belongs to this client. */
export async function getOwned(clientId: string, shareCandidateId: string, withCard = false) {
  const { data: row } = await supabaseAdmin
    .from("shortlist_share_candidates")
    .select(`id, share_id, application_id, candidate_id, name, status, previous_status, undo_until, decided_by, viewed_at${withCard ? ", client_card, hr_note" : ""}, shortlist_shares:share_id (id, job_id, client_id, jobs:job_id (id, title, client_id, recruiter_email, account_manager_email))`)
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
  /** How the interview went (moving on after an interview that took place). */
  feedback?: string | null
  slots?: { start: string; end?: string }[]
  interview?: { mode: string; location: string | null; interviewer: string | null; suggest: boolean; host?: "gatihire" | "own"; durationMin?: number } | null
}

export type MoveResult =
  | { ok: true; status: Stage; undoUntil: string; appFrom: string | null; appTo: string | null; interviewId: string | null; cancelledInterviews: number }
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
  if (from === "withdrawn") return { ok: false, code: 409, error: "GatiHire has withdrawn this candidate. They're no longer available.", status: from }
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
      hold_reason_code: input.to === "on_hold" ? input.reason || "other" : null,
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

  // Interview request: the client's times (proposed) or "GatiHire, suggest times" (needs_scheduling).
  let interviewId: string | null = null
  if (input.to === "interview_r1" || input.to === "interview_r2") {
    const iv = input.interview
    const { data: created } = await supabaseAdmin
      .from("client_interviews")
      .insert({
        share_candidate_id: row.id,
        client_id: viewer.clientId,
        round: input.to === "interview_r2" ? 2 : 1,
        mode: iv?.mode || "video",
        location_or_link: iv?.location ?? null,
        host: iv?.host === "own" ? "own" : "gatihire",
        interviewer_name: iv?.interviewer ?? null,
        duration_min: iv?.durationMin || 45,
        proposed_slots: input.slots || [],
        note: input.note || null,
        status: input.slots?.length ? "proposed" : "needs_scheduling",
        requested_by_contact_id: viewer.contactId,
        created_by: viewer.email,
      })
      .select("id")
      .single()
    interviewId = created?.id ?? null
  }
  // Moving on after an interview that already took place (decided 7 Dec): record
  // its outcome from the move, so it doesn't sit as "feedback needed" forever.
  let closed: { id: string; outcome: string | null }[] = []
  if ((from === "interview_r1" || from === "interview_r2") && input.to !== from) {
    const outcome = afterInterviewOutcome(input.to)
    const { data: held } = await supabaseAdmin
      .from("client_interviews")
      .select("id, chosen_slot, duration_min")
      .eq("share_candidate_id", shareCandidateId)
      .eq("status", "confirmed")
      .is("outcome", null)
    const past = ((held || []) as any[]).filter((x) => x.chosen_slot?.start && Date.parse(x.chosen_slot.start) + Number(x.duration_min || 45) * 60_000 <= Date.now())
    if (past.length) {
      const nowIso = new Date().toISOString()
      const fb = [input.feedback, input.to === "on_hold" ? "Put on hold after the interview." : null].filter(Boolean).join(" ") || null
      await supabaseAdmin.from("client_interviews").update({ status: "completed", outcome, outcome_note: fb, outcome_at: nowIso, handled_at: null, updated_at: nowIso }).in("id", past.map((x) => x.id))
      closed = past.map((x) => ({ id: x.id, outcome }))
    }
  }

  // Leaving the interview stages: open or upcoming interviews are off.
  let cancelled: { id: string; status: string }[] = []
  if (input.to === "rejected" || input.to === "on_hold" || input.to === "offer") {
    const { data: open } = await supabaseAdmin
      .from("client_interviews")
      .select("id, status, chosen_slot")
      .eq("share_candidate_id", row.id)
      .in("status", ["proposed", "needs_scheduling", "reschedule_requested", "confirmed"])
    cancelled = ((open || []) as any[])
      .filter((x) => x.status !== "confirmed" || (x.chosen_slot?.start && Date.parse(x.chosen_slot.start) > Date.now()))
      .map((x) => ({ id: x.id, status: x.status }))
    if (cancelled.length) {
      await supabaseAdmin.from("client_interviews").update({ status: "cancelled", handled_at: null }).in("id", cancelled.map((x) => x.id))
      // Booked ones: take the Google invite off everyone's calendar.
      // Flag (sweep fallback) and tell admin: it cancels the Google invite and tells the candidate.
      await flagInvites(cancelled.map((x) => x.id), "cancel_pending", { event: "cancelled" }).catch(() => {})
    }
  }

  await logEvent({
    clientId: viewer.clientId,
    contactId: viewer.contactId,
    actorEmail: viewer.email,
    type: `moved:${input.to}`,
    shareCandidateId: row.id,
    shareId: share?.id,
    meta: { from, to: input.to, reason: input.reason ?? null, note: input.note ?? null, feedback: input.feedback ?? null, slots: input.slots ?? [], appFrom, appTo, interviewId, cancelled, closed },
  }).catch(() => {})
  await bumpVersion(viewer.clientId)
  return { ok: true, status: input.to, undoUntil, appFrom, appTo, interviewId, cancelledInterviews: cancelled.length }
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
    .update({ status: row.previous_status, previous_status: null, undo_until: null, pass_reason_code: null, hold_reason_code: null, decision_note: null })
    .eq("id", row.id)
    .eq("status", row.status)
    .select("id")
    .maybeSingle()
  if (!reverted) return { ok: false as const, code: 409, error: "This candidate changed again. Refresh to see it." }

  if (row.application_id && meta.appFrom && meta.appTo) {
    await supabaseAdmin.from("applications").update({ status: meta.appFrom }).eq("id", row.application_id).eq("status", meta.appTo)
  }
  if (meta.interviewId) await supabaseAdmin.from("client_interviews").update({ status: "cancelled" }).eq("id", meta.interviewId)
  // Restore interviews the move had cancelled.
  const restoredBooked: string[] = []
  for (const x of (meta.cancelled || []) as { id: string; status: string }[]) {
    const { data: back } = await supabaseAdmin.from("client_interviews").update({ status: x.status }).eq("id", x.id).eq("status", "cancelled").select("id")
    if (back?.length && x.status === "confirmed") restoredBooked.push(x.id)
  }
  // Re-open interviews the move had closed out (outcome recorded from the move).
  for (const x of (meta.closed || []) as { id: string }[]) {
    await supabaseAdmin.from("client_interviews").update({ status: "confirmed", outcome: null, outcome_note: null, outcome_at: null }).eq("id", x.id).eq("status", "completed")
  }
  // Put the Google invite back (same event, same Meet link).
  await flagInvites(restoredBooked, "restore_pending", { event: "restored" }).catch(() => {})
  // The undone move had requested an interview: the candidate may already have the times.
  if (meta.interviewId) await pingEvent([meta.interviewId], "cancelled").catch(() => {})

  await logEvent({ clientId: viewer.clientId, contactId: viewer.contactId, actorEmail: viewer.email, type: "undo", shareCandidateId: row.id, shareId: share?.id, meta: { restored: row.previous_status, undid: row.status } }).catch(() => {})
  await bumpVersion(viewer.clientId)
  return { ok: true as const, status: row.previous_status as Stage }
}

// ── interviews (Home: to-do, upcoming, waiting on GatiHire) ────────────────

export interface ClientInterview {
  id: string
  shareCandidateId: string
  candidate: string
  candidateStatus: Stage
  jobId: string
  jobTitle: string
  round: number
  mode: string | null
  status: string
  proposedSlots: { start: string }[]
  offeredSlots: { start: string }[]
  rescheduleBy: string | null
  chosenStart: string | null
  location: string | null
  interviewer: string | null
  outcome: string | null
  createdAt: string
  confirmedAt: string | null
  /** GatiHire-hosted Google Meet link, once the invite went out. */
  meetLink: string | null
  /** Google Calendar invite sent to everyone (then .ics download is redundant). */
  inviteSent: boolean
  host: string | null
  offeredBy: string | null
  candidateResponse: string | null
  candidateNotifiedAt: string | null
  escalatedAt: string | null
  /** Google Calendar RSVP: accepted | declined | tentative | needsAction | null */
  candidateRsvp: string | null
  clientRsvp: string | null
  durationMin: number
}

/** Open and recent interviews for a client (latest per candidate+round). */
export async function listInterviews(clientId: string): Promise<ClientInterview[]> {
  return versioned(clientId, "interviews", 60, async () => {
    const { data, error } = await supabaseAdmin
      .from("client_interviews")
      .select("id, share_candidate_id, round, mode, status, proposed_slots, offered_slots, reschedule_by, chosen_slot, location_or_link, interviewer_name, outcome, created_at, confirmed_at, meet_link, invite_status, host, offered_by, candidate_response, candidate_notified_at, escalated_at, candidate_rsvp, client_rsvp, duration_min, shortlist_share_candidates:share_candidate_id (name, status, shortlist_shares:share_id (job_id, jobs:job_id (title)))")
      .eq("client_id", clientId)
      .neq("status", "cancelled")
      .gte("created_at", new Date(Date.now() - 90 * 86400_000).toISOString())
      .order("created_at", { ascending: false })
      .limit(200)
    if (error) throw new Error(error.message)
    const seen = new Set<string>()
    const out: ClientInterview[] = []
    for (const r of (data || []) as any[]) {
      const key = `${r.share_candidate_id}:${r.round}`
      if (seen.has(key)) continue
      seen.add(key)
      const sc = one(r.shortlist_share_candidates)
      const share = sc && one(sc.shortlist_shares)
      const job = share && one(share.jobs)
      if (!sc || sc.status === "withdrawn" || sc.status === "rejected") continue
      out.push({
        id: r.id,
        shareCandidateId: r.share_candidate_id,
        candidate: sc.name || "Candidate",
        candidateStatus: sc.status as Stage,
        jobId: share?.job_id || "",
        jobTitle: String(job?.title || "Role").trim(),
        round: Number(r.round || 1),
        mode: r.mode || null,
        status: String(r.status),
        proposedSlots: Array.isArray(r.proposed_slots) ? r.proposed_slots : [],
        offeredSlots: Array.isArray(r.offered_slots) ? r.offered_slots : [],
        rescheduleBy: r.reschedule_by || null,
        chosenStart: r.chosen_slot?.start || null,
        location: r.location_or_link || null,
        interviewer: r.interviewer_name || null,
        outcome: r.outcome || null,
        createdAt: r.created_at,
        confirmedAt: r.confirmed_at || null,
        meetLink: r.meet_link || null,
        inviteSent: r.invite_status === "sent",
        host: r.host || null,
        offeredBy: r.offered_by || null,
        candidateResponse: r.candidate_response || null,
        candidateNotifiedAt: r.candidate_notified_at || null,
        escalatedAt: r.escalated_at || null,
        candidateRsvp: r.candidate_rsvp || null,
        clientRsvp: r.client_rsvp || null,
        durationMin: Number(r.duration_min || 45),
      })
    }
    return out
  })
}

// ── one candidate's interviews (modal timeline + client actions) ───────────

export interface InterviewDetail {
  id: string
  round: number
  mode: string | null
  status: string
  proposedSlots: { start: string }[]
  offeredSlots: { start: string }[]
  chosenStart: string | null
  location: string | null
  interviewer: string | null
  note: string | null
  outcome: string | null
  outcomeNote: string | null
  rescheduleBy: string | null
  rescheduleReason: string | null
  createdAt: string
  confirmedAt: string | null
  createdBy: string | null
  meetLink: string | null
  inviteSent: boolean
  host: string | null
  durationMin: number
  /** Timeline (7 Dec). */
  candidateNotifiedAt: string | null
  candidateResponse: string | null
  candidateRespondedAt: string | null
  confirmedBy: string | null
  outcomeAt: string | null
  updatedAt: string | null
}

const IV_COLS = "id, round, mode, status, proposed_slots, offered_slots, chosen_slot, location_or_link, interviewer_name, note, outcome, outcome_note, reschedule_by, reschedule_reason, created_at, confirmed_at, created_by, duration_min, meet_link, invite_status, host, calendar_event_id, candidate_notified_at, candidate_response, candidate_responded_at, confirmed_by, outcome_at, updated_at"

function toDetail(r: any): InterviewDetail {
  return {
    id: r.id,
    round: Number(r.round || 1),
    mode: r.mode || null,
    status: String(r.status),
    proposedSlots: Array.isArray(r.proposed_slots) ? r.proposed_slots : [],
    offeredSlots: Array.isArray(r.offered_slots) ? r.offered_slots : [],
    chosenStart: r.chosen_slot?.start || null,
    location: r.location_or_link || null,
    interviewer: r.interviewer_name || null,
    note: r.note || null,
    outcome: r.outcome || null,
    durationMin: Number(r.duration_min || 45),
    outcomeNote: r.outcome_note || null,
    rescheduleBy: r.reschedule_by || null,
    rescheduleReason: r.reschedule_reason || null,
    createdAt: r.created_at,
    confirmedAt: r.confirmed_at || null,
    createdBy: r.created_by || null,
    meetLink: r.meet_link || null,
    inviteSent: r.invite_status === "sent",
    host: r.host || null,
    candidateNotifiedAt: r.candidate_notified_at || null,
    candidateResponse: r.candidate_response || null,
    candidateRespondedAt: r.candidate_responded_at || null,
    confirmedBy: r.confirmed_by || null,
    outcomeAt: r.outcome_at || null,
    updatedAt: r.updated_at || null,
  }
}

export async function candidateInterviews(clientId: string, shareCandidateId: string): Promise<InterviewDetail[] | null> {
  const owned = await getOwned(clientId, shareCandidateId)
  if (!owned) return null
  const { data } = await supabaseAdmin.from("client_interviews").select(IV_COLS).eq("share_candidate_id", shareCandidateId).order("created_at", { ascending: true })
  return (data || []).map(toDetail)
}

/** The interview the client is acting on (latest, not cancelled). */
export async function currentInterview(shareCandidateId: string) {
  const { data } = await supabaseAdmin
    .from("client_interviews")
    .select(`${IV_COLS}, client_id, share_candidate_id`)
    .eq("share_candidate_id", shareCandidateId)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()
  return data as any
}

/** Offers made by this client with no accepted/declined answer yet. */
export async function pendingOffers(clientId: string) {
  return versioned(clientId, "offers", 60, async () => {
    const { data } = await supabaseAdmin
      .from("shortlist_share_candidates")
      .select("id, name, decided_at, shortlist_shares!inner(job_id, client_id, jobs:job_id (title))")
      .eq("shortlist_shares.client_id", clientId)
      .eq("status", "offer")
      .is("offer_response", null)
      .limit(50)
    return ((data || []) as any[]).map((r) => {
      const share = one(r.shortlist_shares)
      return { id: String(r.id), candidate: r.name || "Candidate", decidedAt: r.decided_at as string | null, jobId: String(share?.job_id || ""), jobTitle: String(one(share?.jobs)?.title || "Role").trim() }
    })
  })
}
