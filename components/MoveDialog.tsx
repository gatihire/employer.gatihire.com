"use client"

import { useEffect, useState } from "react"
import { REJECT_REASONS, type Stage } from "@/lib/stages"
import { MODES } from "@/lib/interview"
import SlotPicker, { defaultDrafts, draftsProblem, draftsToSlots, type SlotDraft } from "./SlotPicker"

export type MoveSubmit = {
  reason: string | null
  note: string
  slots: { start: string }[]
  interview?: { mode: string; location: string | null; interviewer: string | null; suggest: boolean }
}

export default function MoveDialog({
  to, names, busy, error, warning, onCancel, onSubmit,
}: {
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
  const isInterview = to === "interview_r1" || to === "interview_r2"
  const single = names.length === 1
  const [mode, setMode] = useState<string>("video")
  const [suggest, setSuggest] = useState(!single)
  const [drafts, setDrafts] = useState<SlotDraft[]>(defaultDrafts())
  const [location, setLocation] = useState("")
  const [interviewer, setInterviewer] = useState("")

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onCancel])

  const who = single ? names[0] : `${names.length} candidates`
  const title =
    to === "rejected" ? `${who} — not a fit` : to === "on_hold" ? `Put ${who} on hold` : to === "interview_r1" ? `Interview ${who}` : to === "interview_r2" ? `Second interview with ${who}` : to === "offer" ? `Make an offer to ${who}` : `Move ${who}`
  const slotProblem = isInterview && !suggest ? draftsProblem(drafts) : null
  const canSubmit = (to !== "rejected" || !!reason) && !slotProblem && !busy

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
            slots: isInterview && !suggest ? draftsToSlots(drafts) : [],
            interview: isInterview ? { mode, location: location.trim() || null, interviewer: interviewer.trim() || null, suggest } : undefined,
          })
        }}
      >
        <div>
          <h2 className="pt-h2">{title}</h2>
          {isInterview ? <p className="pt-small" style={{ marginTop: 4 }}>Give a few times that suit you. GatiHire confirms one with the candidate and sends you the calendar invite.</p> : null}
        </div>

        {warning ? <div className="pt-banner">{warning}</div> : null}

        {to === "rejected" ? (
          <div className="pt-field">
            <span>Why isn&apos;t {single ? "this candidate" : "they"} a fit?</span>
            <div className="pt-chips">
              {REJECT_REASONS.map((r) => (
                <button type="button" key={r.id} className="pt-chip sm" aria-pressed={reason === r.id} onClick={() => setReason(r.id)}>{r.label}</button>
              ))}
            </div>
            <small>Your reason helps us send better candidates.</small>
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
                    <input type="checkbox" checked={suggest} onChange={(e) => setSuggest(e.target.checked)} /> Ask GatiHire to suggest times instead
                  </label>
                </div>
                {!suggest ? <SlotPicker value={drafts} onChange={setDrafts} disabled={busy} /> : <div className="pt-banner gh">We&apos;ll check the candidate&apos;s availability and send you 2–3 times to pick from.</div>}
              </>
            ) : <div className="pt-banner gh">For several candidates at once, GatiHire suggests times for each. You can change them per candidate later.</div>}
            <div className="pt-field">
              <span>{mode === "in_person" ? "Address" : mode === "video" ? "Meeting link" : "Number to call"} <span style={{ fontWeight: 400, color: "var(--mute)" }}>(optional)</span></span>
              <input className="pt-input" value={location} maxLength={300} onChange={(e) => setLocation(e.target.value)} placeholder={mode === "in_person" ? "Office address" : mode === "video" ? "Google Meet / Zoom / Teams link" : "We'll call the candidate on…"} />
            </div>
            <div className="pt-field">
              <span>Interviewer <span style={{ fontWeight: 400, color: "var(--mute)" }}>(optional)</span></span>
              <input className="pt-input" value={interviewer} maxLength={120} onChange={(e) => setInterviewer(e.target.value)} placeholder="Name and designation" />
            </div>
          </>
        ) : null}

        <div className="pt-field">
          <label htmlFor="move-note" style={{ fontSize: 13, fontWeight: 600, color: "var(--ink2)" }}>Note for GatiHire <span style={{ fontWeight: 400, color: "var(--mute)" }}>(optional)</span></label>
          <textarea id="move-note" className="pt-textarea" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={to === "rejected" ? "e.g. Needs experience with fleets over 100 trucks" : to === "offer" ? "e.g. Offer at ₹9L, joining in 30 days" : isInterview ? "e.g. Bring portfolio; 45 minutes with our ops head" : ""} />
        </div>

        {error ? <p className="pt-err" role="alert">{error}</p> : null}
        <div style={{ display: "flex", gap: 8, justifyContent: "space-between", alignItems: "center" }}>
          <span className="pt-small">You can undo this for 10 minutes.</span>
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
