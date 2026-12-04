"use client"

import { istToIso, slotProblem, timeOptions, SLOT_RULES } from "@/lib/interview"

export type SlotDraft = { date: string; time: string }

/** Tomorrow's date in IST as YYYY-MM-DD, plus N days. */
export function istDate(daysAhead: number) {
  const d = new Date(Date.now() + 330 * 60_000 + daysAhead * 86400_000)
  return d.toISOString().slice(0, 10)
}
export const defaultDrafts = (): SlotDraft[] => [{ date: istDate(1), time: "11:00" }, { date: istDate(2), time: "15:00" }]
export const draftsToSlots = (d: SlotDraft[]) => d.map((x) => istToIso(x.date, x.time)).filter(Boolean).map((start) => ({ start: start! }))
/** First problem across the drafts, in words. */
export function draftsProblem(d: SlotDraft[]): string | null {
  for (const x of d) {
    const iso = istToIso(x.date, x.time)
    if (!iso) return "Pick a date and time for each option."
    const p = slotProblem(iso)
    if (p) return p
  }
  return null
}

export default function SlotPicker({ value, onChange, disabled }: { value: SlotDraft[]; onChange: (v: SlotDraft[]) => void; disabled?: boolean }) {
  const times = timeOptions()
  const set = (i: number, patch: Partial<SlotDraft>) => onChange(value.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  return (
    <div className="pt-field">
      {value.map((s, i) => {
        const iso = istToIso(s.date, s.time)
        const problem = iso ? slotProblem(iso) : null
        return (
          <div key={i}>
            <div className="pt-slot">
              <span className="pt-small" style={{ width: 62 }}>Option {i + 1}</span>
              <input className="pt-input" type="date" value={s.date} min={istDate(0)} max={istDate(SLOT_RULES.maxDaysAhead)} disabled={disabled} onChange={(e) => set(i, { date: e.target.value })} aria-label={`Option ${i + 1} date`} />
              <select className="pt-select" style={{ height: 40, width: 104 }} value={s.time} disabled={disabled} onChange={(e) => set(i, { time: e.target.value })} aria-label={`Option ${i + 1} time (IST)`}>
                {times.map((t) => <option key={t} value={t}>{new Date(`2000-01-01T${t}:00`).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</option>)}
              </select>
              {value.length > 1 ? <button type="button" className="pt-btn sm ghost" disabled={disabled} onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove option ${i + 1}`}>✕</button> : null}
            </div>
            {problem ? <p className="pt-err" style={{ fontSize: 12.5, margin: "4px 0 0 68px" }}>{problem}</p> : null}
          </div>
        )
      })}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        {value.length < SLOT_RULES.max ? <button type="button" className="pt-link" style={{ fontSize: 13 }} disabled={disabled} onClick={() => onChange([...value, { date: istDate(value.length + 1), time: "11:00" }])}>+ Add another time</button> : <span />}
        <small>Times are in IST (India)</small>
      </div>
    </div>
  )
}
