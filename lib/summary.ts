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
  /** Added 6 Dec (portal_board migration 20261209); absent on older cached rows. */
  must_haves?: { met: number; partial: number; total: number } | null
  cv_counts?: { pros: number; gaps: number } | null
  why?: string | null
  call_duration?: number | null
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
    must_haves: {
      met: (card.resume_fit?.must_haves || []).filter((m) => m.status === "met").length,
      partial: (card.resume_fit?.must_haves || []).filter((m) => m.status === "partial").length,
      total: (card.resume_fit?.must_haves || []).length,
    },
    cv_counts: { pros: (card.resume_fit?.pros || []).length, gaps: (card.resume_fit?.gaps || []).length },
    why: card.brief?.highlights?.[0] || card.resume_fit?.pros?.[0] || null,
    call_duration: card.call?.duration_sec ?? null,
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
