import type { Snapshot } from "@/lib/snapshot"

/** CV match badge + call verdict chip + must-haves (same everywhere). */
export function Signals({ s, size = "md", showNoCall = true }: { s: Snapshot; size?: "sm" | "md" | "lg"; showNoCall?: boolean }) {
  return (
    <div className={`pt-sig ${size}`}>
      {s.cv ? <span className={`pt-cv ${s.cv.band}`} title="How well the CV matches your job">{s.cv.score}%<small>CV</small></span>
        : s.cvReviewed ? <span className="pt-cv low" title="Reviewed by GatiHire against your job">CV reviewed</span> : null}
      {s.call ? <span className={`pt-call ${s.call.tone}`} title="Verdict from GatiHire's screening call"><i aria-hidden />{s.call.label}</span>
        : s.noCall && showNoCall ? <span className="pt-call none" title="Shared on CV, no screening call">No call</span> : null}
      {s.mustHaves ? <span className="pt-mh" title="Your must-haves found on the CV">{s.mustHaves}</span>
        : s.cvLine ? <span className="pt-mh" title="From the CV review">{s.cvLine}</span> : null}
      {s.recording ? <span className="pt-rec" title="Call recording available" aria-label="Call recording available"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M3 14v-2a9 9 0 0 1 18 0v2" /><path d="M21 15a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2zM3 15a2 2 0 0 0 2 2h1v-5H5a2 2 0 0 0-2 2z" /></svg></span> : null}
    </div>
  )
}

/** Experience · notice · expected CTC · city, as small chips. */
export function FactChips({ s, max = 4 }: { s: Snapshot; max?: number }) {
  if (!s.facts.length) return null
  return (
    <div className="pt-facts">
      {s.facts.slice(0, max).map((f) => <span key={f.key} className={f.good ? "good" : ""} title={f.label}>{f.value}</span>)}
    </div>
  )
}

/**
 * The profile's score strip (7 Dec): CV match, screening call and must-haves as
 * big, plain figures at the top of the profile. Same client-safe rules as the
 * chips: CV % only from 60, call shown as a positive label or "Screened".
 */
export function ScoreBar({ s, mustHaves, callSec, onPick }: {
  s: Snapshot
  mustHaves?: { met: number; partial: number; total: number } | null
  callSec?: number | null
  onPick?: (tab: "resume" | "call" | "overview") => void
}) {
  const tile = (key: string, tab: "resume" | "call" | "overview", label: string, big: React.ReactNode, sub: React.ReactNode, tone: string, meter?: number) => (
    <button key={key} type="button" className={`pt-score-t ${tone}`} onClick={() => onPick?.(tab)}>
      <span className="pt-score-k">{label}</span>
      <span className="pt-score-v">{big}</span>
      {meter != null ? <span className="pt-meter" aria-hidden><i className={tone} style={{ width: `${Math.max(4, Math.min(100, meter))}%` }} /></span> : null}
      <span className="pt-score-s">{sub}</span>
    </button>
  )
  const mins = callSec && callSec > 0 ? Math.max(1, Math.round(callSec / 60)) : null
  const callWord = s.call ? s.call.label.replace(/ (on|by) call$/i, "") : null
  return (
    <div className="pt-scorebar" aria-label="Scores">
      {s.cv
        ? tile("cv", "resume", "CV match", `${s.cv.score}%`, s.cv.band === "high" ? "Strong match with your job" : "Good match with your job", s.cv.band, s.cv.score)
        : tile("cv", "resume", "CV match", "Reviewed", s.cvReviewed ? "Checked against your job by GatiHire" : "No CV score yet", "muted")}
      {s.call
        ? tile("call", "call", "Screening call", callWord, [mins ? `${mins} min call` : null, s.recording ? "recording available" : null].filter(Boolean).join(" · ") || "Screened by GatiHire", s.call.tone === "ok" ? "high" : s.call.tone === "info" ? "info" : "muted")
        : tile("call", "call", "Screening call", "Not called", "Shared on the CV and recruiter review", "muted")}
      {mustHaves && mustHaves.total
        ? tile("mh", "overview", "Must-haves", <>{mustHaves.met}<small>/{mustHaves.total}</small></>, mustHaves.partial ? `met · ${mustHaves.partial} partly` : "met on the CV", mustHaves.met === mustHaves.total ? "high" : "mid")
        : null}
    </div>
  )
}
