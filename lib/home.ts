/**
 * What the client should do next, in plain words. Pure (tested).
 * Built from role counts and interviews; no database access here.
 */
import type { ClientInterview, RoleSummary } from "@/lib/data"

export type TodoKind = "review" | "feedback" | "pick_times" | "pick_offered" | "offer"
export interface TodoItem {
  kind: TodoKind
  title: string
  detail: string
  cta: string
  href: string
  /** Sort: higher first. */
  weight: number
}

const IST = "Asia/Kolkata"
export function fmtWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: IST })
}
export function daysSince(iso: string | null, now = Date.now()) {
  return iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 86400_000)) : 0
}
export const roundName = (n: number) => (n >= 2 ? "second interview" : "first interview")
const first = (name: string) => name.split(" ")[0]

export function buildTodo(roles: RoleSummary[], interviews: ClientInterview[], now = Date.now()): TodoItem[] {
  const out: TodoItem[] = []
  for (const r of roles) {
    if (!r.counts.pending) continue
    const d = daysSince(r.oldestPendingAt, now)
    out.push({
      kind: "review",
      title: `Review ${r.counts.pending} candidate${r.counts.pending === 1 ? "" : "s"} for ${r.title}`,
      detail: [r.location, d >= 1 ? `oldest shared ${d} day${d === 1 ? "" : "s"} ago` : "shared today", r.newSinceVisit && r.lastSeenAt ? `${r.newSinceVisit} new since your last visit` : null].filter(Boolean).join(" · "),
      cta: "Review",
      href: `/roles/${r.jobId}`,
      weight: 50 + Math.min(d, 30),
    })
  }
  for (const iv of interviews) {
    const href = `/roles/${iv.jobId}?c=${iv.shareCandidateId}`
    if (iv.status === "confirmed" && iv.chosenStart && new Date(iv.chosenStart).getTime() + 60 * 60_000 < now && !iv.outcome) {
      out.push({ kind: "feedback", title: `How did ${first(iv.candidate)}'s ${roundName(iv.round)} go?`, detail: `${iv.jobTitle} · ${fmtWhen(iv.chosenStart)}`, cta: "Give feedback", href, weight: 90 })
    } else if (iv.status === "reschedule_requested") {
      const title = iv.outcome === "candidate_no_show" ? `${first(iv.candidate)} missed the interview` : iv.rescheduleBy === "client" ? `Pick new times for ${first(iv.candidate)}'s ${roundName(iv.round)}` : `${first(iv.candidate)} needs other times`
      out.push({ kind: "pick_times", title, detail: `${iv.jobTitle} · ${roundName(iv.round)}`, cta: "Choose times", href, weight: 95 })
    } else if (iv.status === "needs_scheduling" && iv.offeredSlots.length) {
      out.push({ kind: "pick_offered", title: `Pick a time for ${first(iv.candidate)}'s ${roundName(iv.round)}`, detail: `${iv.offeredBy === "candidate" ? `${first(iv.candidate)} suggested` : "GatiHire offered"} ${iv.offeredSlots.length} time${iv.offeredSlots.length === 1 ? "" : "s"} · ${iv.jobTitle}`, cta: "Pick a time", href, weight: 92 })
    }
  }
  return out.sort((a, b) => b.weight - a.weight)
}

/** Confirmed and still ahead, soonest first. */
export function upcoming(interviews: ClientInterview[], now = Date.now()) {
  return interviews
    .filter((iv) => iv.status === "confirmed" && iv.chosenStart && new Date(iv.chosenStart).getTime() > now - 30 * 60_000)
    .sort((a, b) => a.chosenStart!.localeCompare(b.chosenStart!))
}

/** Requested by the client; GatiHire is confirming with the candidate. */
export function waitingOnGatiHire(interviews: ClientInterview[]) {
  return interviews.filter((iv) => iv.status === "proposed" || (iv.status === "needs_scheduling" && !iv.offeredSlots.length))
}

/** Offers the client hasn't told us about yet (from board data). */
export function offerTodo(c: { id: string; jobId: string; jobTitle: string; candidate: string; decidedAt: string | null }, now = Date.now()): TodoItem {
  return { kind: "offer", title: `Did ${first(c.candidate)} accept the offer?`, detail: c.jobTitle, cta: "Update", href: `/roles/${c.jobId}?c=${c.id}`, weight: 70 + Math.min(daysSince(c.decidedAt, now), 20) }
}

/** Booked interview → card props (components/InterviewCard). */
export function ivCard(iv: ClientInterview) {
  return {
    id: iv.id, candidate: iv.candidate, jobId: iv.jobId, jobTitle: iv.jobTitle, shareCandidateId: iv.shareCandidateId, round: iv.round, mode: iv.mode,
    start: iv.chosenStart!, durationMin: iv.durationMin, interviewer: iv.interviewer, meetLink: iv.meetLink, location: iv.location, candidateRsvp: iv.candidateRsvp, clientRsvp: iv.clientRsvp,
  }
}

/** Waiting on the candidate (or GatiHire): one plain sentence + when it was sent. */
export function waitingLine(iv: ClientInterview) {
  const f = first(iv.candidate)
  if (iv.candidateResponse === "not_interested") return `GatiHire is checking with ${f}`
  if (iv.escalatedAt) return `GatiHire is following up with ${f}`
  return iv.proposedSlots.length ? `Waiting for ${f} to pick a time` : `Waiting for ${f}'s free times`
}
