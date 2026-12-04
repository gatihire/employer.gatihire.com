"use client"

import { useEffect, useState } from "react"
import { REJECT_REASONS, type Stage } from "@/lib/stages"

/** Local "YYYY-MM-DDTHH:mm" for a datetime-local input, N days from now at 11:00. */
function defaultSlot(daysAhead: number) {
  const d = new Date()
  d.setDate(d.getDate() + daysAhead)
  d.setHours(11, 0, 0, 0)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function MoveDialog({
  to,
  names,
  busy,
  error,
  onCancel,
  onSubmit,
}: {
  to: Stage
  names: string[]
  busy: boolean
  error: string | null
  onCancel: () => void
  onSubmit: (v: { reason: string | null; note: string; slots: { start: string }[] }) => void
}) {
  const [reason, setReason] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const isInterview = to === "interview_r1" || to === "interview_r2"
  const single = names.length === 1
  const [slots, setSlots] = useState<string[]>(isInterview && single ? [defaultSlot(1), defaultSlot(2)] : [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onCancel])

  const who = single ? names[0] : `${names.length} candidates`
  const title =
    to === "rejected" ? `${who} — not a fit` : to === "on_hold" ? `Put ${who} on hold` : to === "interview_r1" ? `Interview ${who}` : to === "interview_r2" ? `Second interview with ${who}` : to === "offer" ? `Make an offer to ${who}` : `Move ${who}`
  const canSubmit = (to !== "rejected" || !!reason) && !busy
  const now = Date.now()
  const validSlots = slots.filter((s) => s && Date.parse(s) > now)

  return (
    <div className="pt-scrim" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <form
        className="pt-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onSubmit={(e) => {
          e.preventDefault()
          if (canSubmit) onSubmit({ reason, note: note.trim(), slots: validSlots.map((s) => ({ start: new Date(s).toISOString() })) })
        }}
      >
        <h2 className="pt-h2">{title}</h2>

        {to === "rejected" ? (
          <div className="pt-field">
            <span>Why isn&apos;t {single ? "this candidate" : "they"} a fit?</span>
            <div className="pt-chips">
              {REJECT_REASONS.map((r) => (
                <button type="button" key={r.id} className="pt-chip" aria-pressed={reason === r.id} onClick={() => setReason(r.id)}>{r.label}</button>
              ))}
            </div>
          </div>
        ) : null}

        {isInterview && single ? (
          <div className="pt-field">
            <span>Times that suit you</span>
            <small>Give 2–3 options. GatiHire confirms one with the candidate and sends you the invite.</small>
            {slots.map((s, i) => (
              <div className="pt-slot" key={i}>
                <input className="pt-input" type="datetime-local" value={s} min={defaultSlot(0).slice(0, 16)} onChange={(e) => setSlots((p) => p.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Preferred time ${i + 1}`} />
                <button type="button" className="pt-btn sm ghost" onClick={() => setSlots((p) => p.filter((_, j) => j !== i))} aria-label="Remove this time">✕</button>
              </div>
            ))}
            {slots.length < 5 ? <button type="button" className="pt-btn sm" style={{ alignSelf: "flex-start" }} onClick={() => setSlots((p) => [...p, defaultSlot(p.length + 1)])}>+ Add a time</button> : null}
          </div>
        ) : null}

        <div className="pt-field">
          <label htmlFor="move-note" style={{ fontSize: 13, fontWeight: 600, color: "var(--ink2)" }}>Note for GatiHire <span style={{ fontWeight: 400, color: "var(--mute)" }}>(optional)</span></label>
          <textarea id="move-note" className="pt-textarea" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={to === "rejected" ? "e.g. Needs experience with fleets over 100 trucks" : to === "offer" ? "e.g. Offer at ₹9L, joining in 30 days" : "e.g. Interview with our ops head"} />
        </div>

        {error ? <p className="pt-err" role="alert">{error}</p> : null}
        <p className="pt-small">You can undo this for 10 minutes.</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button type="button" className="pt-btn ghost" onClick={onCancel}>Cancel</button>
          <button type="submit" className={`pt-btn ${to === "rejected" ? "danger" : "primary"}`} disabled={!canSubmit}>{busy ? "Saving…" : to === "rejected" ? "Mark not a fit" : to === "on_hold" ? "Put on hold" : isInterview ? "Request interview" : "Confirm"}</button>
        </div>
      </form>
    </div>
  )
}
