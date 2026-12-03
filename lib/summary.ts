/**
 * The slim per-candidate view used on the board. Pure, so client components
 * can import the type. Mirrors the `summary` built by the SQL function
 * public.portal_board — keep both in step.
 */
import type { ClientCard, ClientCardFact, ClientVerdict, EvidenceStatus } from "@/lib/card/client-card"

export interface CardSummary {
  headline: ClientCard["headline"]
  facts: ClientCardFact[]
  verdict: ClientVerdict | null
  call_available: boolean
  recording_available: boolean
  resume_score: number | null
  skills: string[]
  evidence: { label: string; status: EvidenceStatus }[]
}

export function summarize(card: ClientCard): CardSummary {
  return {
    headline: card.headline,
    facts: card.facts,
    verdict: card.call.verdict,
    call_available: card.call.available,
    recording_available: card.call.recording_available,
    resume_score: card.resume_fit.score,
    skills: card.skills,
    evidence: card.call.evidence.map((e) => ({ label: e.label, status: e.status })),
  }
}

export function factValue(s: CardSummary | ClientCard, label: string): string | null {
  return s.facts.find((f) => f.label === label)?.value || null
}

/** Days from a notice-period string ("30 days", "Immediate", "2 months"), for sorting. */
export function noticeDays(v: string | null): number {
  if (!v) return 999
  const t = v.toLowerCase()
  if (/immediate|serving|0\s*day/.test(t)) return 0
  const n = Number((t.match(/\d+/) || [])[0])
  if (!Number.isFinite(n)) return 999
  return /month/.test(t) ? n * 30 : /week/.test(t) ? n * 7 : n
}
