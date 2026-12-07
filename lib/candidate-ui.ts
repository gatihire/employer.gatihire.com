/**
 * How a candidate is described to the client, everywhere (list, board, modal).
 * Pure; plain words, one status line per candidate.
 */
import { tidyPlace, yearsLabel } from "./tidy"
import type { BoardCandidate } from "@/lib/data"
import { HOLD_REASONS, REJECT_REASONS, STAGE_LABEL } from "@/lib/stages"
import { factValue } from "@/lib/summary"

const IST = "Asia/Kolkata"
export const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: IST })
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: IST })

export function ago(iso: string | null) {
  if (!iso) return ""
  const m = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.floor(h / 24)
  return d === 1 ? "yesterday" : `${d} days ago`
}

/** The call verdict in words a hiring manager would use. */
export const MATCH: Record<string, string> = {
  strong_fit: "Strong match",
  good_fit: "Good match",
  possible_fit: "Screened by call",
  not_fit: "Screened by call",
}

export type Tone = "you" | "gh" | "ok" | "bad" | "plain"

/** The single status line: what's happening and whose move it is. */
export function statusLine(c: BoardCandidate): { text: string; tone: Tone } {
  const iv = c.interview
  switch (c.status) {
    case "pending":
      return { text: "Waiting for your decision", tone: "you" }
    case "on_hold":
      {
        const hr = c.reason ? HOLD_REASONS.find((x) => x.id === c.reason)?.label : null
        return { text: `On hold${hr ? ` · ${hr.toLowerCase()}` : ""}${c.decidedBy ? ` · ${c.decidedBy.split(" ")[0]}` : ""}`, tone: "plain" }
      }
    case "interview_r1":
    case "interview_r2": {
      const round = c.status === "interview_r2" ? "Second interview" : "First interview"
      if (iv?.status === "confirmed" && iv.chosen_slot?.start) {
        const past = new Date(iv.chosen_slot.start).getTime() + 60 * 60_000 < Date.now()
        return past ? { text: `${round} done · tell us how it went`, tone: "you" } : { text: `${round} · ${fmtWhen(iv.chosen_slot.start)}${iv.candidate_rsvp === "accepted" ? " · candidate accepted ✓" : ""}`, tone: "ok" }
      }
      if (iv?.candidate_response === "not_interested" && (iv.status === "proposed" || iv.status === "needs_scheduling")) return { text: `${round} · GatiHire is checking with the candidate`, tone: "gh" }
      if (iv?.status === "reschedule_requested") {
        if (iv.outcome === "candidate_no_show") return { text: `${round} · candidate missed it`, tone: "you" }
        return { text: iv.reschedule_by === "client" ? `${round} · pick new times` : `${round} · candidate needs other times`, tone: "you" }
      }
      if (iv?.status === "needs_scheduling" && iv.offered_slots?.length) return { text: iv.offered_by === "candidate" ? `${round} · candidate suggested times` : `${round} · pick one of the offered times`, tone: "you" }
      if (iv?.status === "completed") return { text: `${round} done`, tone: "ok" }
      if (iv?.status === "proposed" || iv?.status === "needs_scheduling") {
        const sent = iv.candidate_notified_at ? Date.parse(iv.candidate_notified_at) : null
        if (iv.escalated_at || (sent && Date.now() - sent > 24 * 3600_000)) return { text: `${round} · GatiHire is following up with the candidate`, tone: "gh" }
        if (sent) return { text: `${round} · ${iv.status === "proposed" ? "waiting for the candidate to pick a time" : "waiting for the candidate's times"} · sent ${ago(iv.candidate_notified_at!)}`, tone: "gh" }
        return { text: `${round} · sending your request to the candidate`, tone: "gh" }
      }
      return { text: `${round} · being arranged`, tone: "gh" }
    }
    case "offer":
      if (c.offerResponse === "accepted") return { text: `Offer accepted${c.joiningDate ? ` · joins ${fmtDate(c.joiningDate)}` : ""}`, tone: "ok" }
      if (c.offerResponse === "declined") return { text: "Offer declined", tone: "bad" }
      return { text: "Offer · tell us if they accept", tone: "you" }
    case "rejected": {
      const r = c.reason ? REJECT_REASONS.find((x) => x.id === c.reason)?.label : null
      return { text: `Not selected${r ? ` · ${r.toLowerCase()}` : ""}`, tone: "bad" }
    }
    case "withdrawn":
      return { text: "No longer available", tone: "plain" }
  }
  return { text: STAGE_LABEL[c.status], tone: "plain" }
}

/** "Why we picked them" in one line: HR's note, else nothing (the call summary is in the modal). */
export function whyLine(c: BoardCandidate): string | null {
  return c.hrNote?.trim() || null
}

/** Key facts for the list row, in a fixed order. */
export function keyFacts(c: BoardCandidate): { label: string; value: string }[] {
  const s = c.summary
  const out: { label: string; value: string }[] = []
  if (yearsLabel(s.headline.experience_years)) out.push({ label: "Experience", value: yearsLabel(s.headline.experience_years)! })
  const notice = factValue(s, "Notice period")
  if (notice) out.push({ label: "Notice", value: notice })
  const exp = factValue(s, "Expected CTC")
  if (exp) out.push({ label: "Expects", value: exp })
  const cur = factValue(s, "Current CTC")
  if (cur) out.push({ label: "Current", value: cur })
  if (s.headline.location) out.push({ label: "Location", value: tidyPlace(s.headline.location)! })
  return out
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("")
}

/** "ABHISHEK MITTAL" → "Abhishek Mittal"; mixed-case names are left alone. */
export function prettyName(name: string) {
  const n = (name || "").trim()
  if (!n || n !== n.toUpperCase()) return n
  return n.toLowerCase().replace(/(^|[\s.'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
}
