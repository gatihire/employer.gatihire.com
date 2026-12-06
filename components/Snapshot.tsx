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
