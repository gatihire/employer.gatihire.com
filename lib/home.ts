/**
 * What the client should do next, in plain words. Pure (tested).
 * Built from role counts and interviews; no database access here.
 */
import type { ClientInterview, RoleSummary } from "@/lib/data"

export type TodoKind = "review" | "feedback" | "pick_times" | "offer"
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
      out.push({ kind: "pick_times", title: `${first(iv.candidate)} can't make those times — pick new ones`, detail: `${iv.jobTitle} · ${roundName(iv.round)}`, cta: "Choose times", href, weight: 95 })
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
  return interviews.filter((iv) => iv.status === "proposed" || iv.status === "needs_scheduling")
}
