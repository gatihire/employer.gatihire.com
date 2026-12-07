"use client"

import { useEffect, useState } from "react"
import { HOLD_REASONS, REJECT_REASONS, type Stage } from "@/lib/stages"
import { DEFAULT_DURATION, DURATIONS, MODES, durationLabel } from "@/lib/interview"
import SlotPicker, { defaultDrafts, draftsProblem, draftsToSlots, type SlotDraft } from "./SlotPicker"

export type MoveSubmit = {
  reason: string | null
  note: string
  /** How the interview went (shown when the candidate already had one). */
  feedback?: string
  slots: { start: string }[]
  interview?: { mode: string; location: string | null; interviewer: string | null; suggest: boolean; host: "gatihire" | "own"; durationMin: number }
}

export default function MoveDialog({
  to, names, busy, error, warning, onCancel, onSubmit, afterInterview,
}: {
  /** e.g. "first interview on Sat 5 Dec": asks how it went, saved with the move. */
  afterInterview?: string | null
  to: Stage
  names: string[]
  busy: boolean
  error: string | null
  /** e.g. "This cancels the interview on Wed 11 am." */
  warning?: string | null
  onCancel: () => void
  onSubmit: (v: MoveSubmit) => void
}) {
  const [reason, setReason] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const [feedback, setFeedback] = useState("")
  const isInterview = to === "interview_r1" || to === "interview_r2"
  const single = names.length === 1
  const [mode, setMode] = useState<string>("video")
  const [suggest, setSuggest] = useState(!single)
  const [drafts, setDrafts] = useState<SlotDraft[]>(defaultDrafts())
  const [duration, setDuration] = useState(DEFAULT_DURATION)
  const [location, setLocation] = useState("")
  const [interviewer, setInterviewer] = useState("")
  const [host, setHost] = useState<"gatihire" | "own">("gatihire")
  const ownLink = mode === "video" && host === "own"

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onCancel])

  const who = single ? names[0] : `${names.length} candidates`
  const title =
    to === "rejected" ? `${who} is not a fit` : to === "on_hold" ? `Put ${who} on hold` : to === "interview_r1" ? `Interview ${who}` : to === "interview_r2" ? `Second interview with ${who}` : to === "offer" ? `Make an offer to ${who}` : `Move ${who}`
  const slotProblem = isInterview && !suggest ? draftsProblem(drafts) : null
  const linkMissing = isInterview && ownLink && !location.trim()
  const needsReason = to === "rejected" || to === "on_hold"
  const noteMissing = needsReason && reason === "other" && !note.trim()
  const canSubmit = (!needsReason || !!reason) && !noteMissing && !slotProblem && !linkMissing && !busy

  return (
    <div className="pt-scrim top" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <form
        className="pt-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onSubmit={(e) => {
          e.preventDefault()
          if (!canSubmit) return
          onSubmit({
            reason,
            note: note.trim(),
            feedback: afterInterview ? feedback.trim() : undefined,
            slots: isInterview && !suggest ? draftsToSlots(drafts) : [],
            interview: isInterview ? { mode, location: mode === "video" && host === "gatihire" ? null : location.trim() || null, interviewer: interviewer.trim() || null, suggest, host: mode === "video" ? host : "gatihire", durationMin: duration } : undefined,
          })
        }}
      >
        <div>
          <h2 className="pt-h2">{title}</h2>
          {isInterview ? <p className="pt-small" style={{ marginTop: 4 }}>Give a few times that suit you. We send them straight to the candidate; once they pick one, everyone gets the calendar invite.</p> : null}
        </div>

        {warning ? <div className="pt-banner">{warning}</div> : null}

        {needsReason ? (
          <div className="pt-field">
            <span>{to === "on_hold" ? "Why are you putting them on hold?" : <>Why isn&apos;t {single ? "this candidate" : "they"} a fit?</>} <span style={{ color: "var(--bad, #b42318)" }}>*</span></span>
            <div className="pt-chips">
              {(to === "on_hold" ? HOLD_REASONS : REJECT_REASONS).map((r) => (
                <button type="button" key={r.id} className="pt-chip sm" aria-pressed={reason === r.id} onClick={() => setReason(r.id)}>{r.label}</button>
              ))}
            </div>
            <small>{to === "on_hold" ? "Helps us know whether to keep them for you or share other candidates." : "Your reason helps us send better candidates."}</small>
          </div>
        ) : null}

        {isInterview ? (
          <>
            <div className="pt-field">
              <span>How</span>
              <div className="pt-chips">
                {MODES.map((m) => <button type="button" key={m.id} className="pt-chip sm" aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>{m.label}</button>)}
              </div>
            </div>
            {single ? (
              <>
                <div className="pt-field">
                  <span>When</span>
                  <label className="pt-small" style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink2)" }}>
                    <input type="checkbox" checked={suggest} onChange={(e) => setSuggest(e.target.checked)} /> Ask the candidate for their times instead
                  </label>
                </div>
                {!suggest ? <SlotPicker value={drafts} onChange={setDrafts} disabled={busy} duration={duration} onDuration={setDuration} /> : (
                  <>
                    <div className="pt-banner gh">We&apos;ll ask the candidate when they&apos;re free and send you their times to pick from.</div>
                    <label className="pt-field"><span>Interview length</span><select className="pt-select" style={{ height: 40, maxWidth: 200 }} value={duration} onChange={(e) => setDuration(Number(e.target.value))}>{DURATIONS.map((d) => <option key={d} value={d}>{durationLabel(d)}</option>)}</select></label>
                  </>
                )}
              </>
            ) : <div className="pt-banner gh">For several candidates at once, we ask each candidate for their times; you pick one per candidate.</div>}
            {mode === "video" ? (
              <div className="pt-field">
                <span>Video link</span>
                <div className="pt-chips">
                  <button type="button" className="pt-chip sm" aria-pressed={host === "gatihire"} onClick={() => setHost("gatihire")}>GatiHire sets up Google Meet</button>
                  <button type="button" className="pt-chip sm" aria-pressed={host === "own"} onClick={() => setHost("own")}>We&apos;ll use our own link</button>
                </div>
                {host === "gatihire" ? <small>Once the candidate confirms, everyone gets a Google Calendar invite with the same Meet link.</small> : null}
              </div>
            ) : null}
            {mode !== "video" || host === "own" ? (
              <div className="pt-field">
                <span>{mode === "in_person" ? "Address" : mode === "video" ? "Your meeting link" : "Number to call"} {ownLink ? null : <span style={{ fontWeight: 400, color: "var(--mute)" }}>(optional)</span>}</span>
                <input className="pt-input" value={location} maxLength={300} onChange={(e) => setLocation(e.target.value)} placeholder={mode === "in_person" ? "Office address" : mode === "video" ? "Zoom / Teams / Meet link" : "We'll call the candidate on…"} />
                {linkMissing ? <small style={{ color: "var(--bad, #b42318)" }}>Add your link, or let GatiHire set up Google Meet.</small> : null}
              </div>
            ) : null}
            <div className="pt-field">
              <span>Interviewer <span style={{ fontWeight: 400, color: "var(--mute)" }}>(optional)</span></span>
              <input className="pt-input" value={interviewer} maxLength={120} onChange={(e) => setInterviewer(e.target.value)} placeholder="Name and designation" />
            </div>
          </>
        ) : null}

        {afterInterview ? (
          <div className="pt-field">
            <label htmlFor="move-feedback" style={{ fontSize: 13, fontWeight: 600, color: "var(--ink2)" }}>How did the {afterInterview} go? <span style={{ fontWeight: 400, color: "var(--mute)" }}>(optional, helps us send better candidates)</span></label>
            <textarea id="move-feedback" className="pt-textarea" maxLength={500} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="e.g. Strong on operations, needs more client handling" />
          </div>
        ) : null}

        <div className="pt-field">
          <label htmlFor="move-note" style={{ fontSize: 13, fontWeight: 600, color: "var(--ink2)" }}>Note for GatiHire {reason === "other" && needsReason ? <span style={{ color: "var(--bad, #b42318)" }}>* required for “Other”</span> : <span style={{ fontWeight: 400, color: "var(--mute)" }}>(optional)</span>}</label>
          <textarea id="move-note" className="pt-textarea" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={to === "rejected" ? "e.g. Needs experience with fleets over 100 trucks" : to === "offer" ? "e.g. Offer at ₹9L, joining in 30 days" : isInterview ? "e.g. Bring portfolio; 45 minutes with our ops head" : ""} />
        </div>

        {error ? <p className="pt-err" role="alert">{error}</p> : null}
        <div style={{ display: "flex", gap: 8, justifyContent: "space-between", alignItems: "center" }}>
          <span />
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="pt-btn ghost" onClick={onCancel}>Cancel</button>
            <button type="submit" className={`pt-btn ${to === "rejected" ? "danger" : "primary"}`} disabled={!canSubmit}>
              {busy ? "Saving…" : to === "rejected" ? "Mark not a fit" : to === "on_hold" ? "Put on hold" : isInterview ? "Request interview" : to === "offer" ? "Record offer" : "Confirm"}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
