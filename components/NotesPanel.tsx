"use client"

import { useCallback, useEffect, useState } from "react"
import { ago } from "@/lib/candidate-ui"

type Note = { id: string; kind: "note" | "scorecard"; body: string | null; rating: number | null; author_name: string; created_at: string; mine?: boolean }

export function Stars({ value, onChange, size = 18 }: { value: number; onChange?: (n: number) => void; size?: number }) {
  return (
    <span className="pt-stars" role={onChange ? "radiogroup" : undefined} aria-label={`${value} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => onChange
        ? <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => onChange(n === value ? 0 : n)} style={{ fontSize: size }} className={n <= value ? "on" : ""}>★</button>
        : <span key={n} style={{ fontSize: size }} className={n <= value ? "on" : ""} aria-hidden>★</span>)}
    </span>
  )
}

/** The client team's notes and interview scorecards on one candidate. */
export default function NotesPanel({ id, name }: { id: string; name: string }) {
  const [notes, setNotes] = useState<Note[] | null>(null)
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/candidates/${id}/notes`, { cache: "no-store" })
      const j = await r.json().catch(() => ({}))
      setNotes(j.notes || [])
    } catch { setNotes([]) }
  }, [id])
  useEffect(() => { setNotes(null); setText(""); void load() }, [load])

  const add = async () => {
    if (!text.trim()) return
    setBusy(true); setErr(null)
    try {
      const r = await fetch(`/api/candidates/${id}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "note", body: text }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(j.error || "Couldn't save."); return }
      setNotes((n) => [j.note, ...(n || [])]); setText("")
    } catch { setErr("You seem to be offline.") } finally { setBusy(false) }
  }

  return (
    <section className="pt-section" style={{ gap: 14 }}>
      <div className="pt-card pt-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <textarea className="pt-textarea" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Add a note about ${name.split(" ")[0]} for your team`}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void add() }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span className="pt-small">Visible to your team and GatiHire.</span>
          <button className="pt-btn primary sm" disabled={busy || !text.trim()} onClick={add}>{busy ? "Saving…" : "Add note"}</button>
        </div>
        {err ? <p className="pt-err" role="alert">{err}</p> : null}
      </div>
      {notes === null ? <div className="pt-skel" style={{ height: 80 }} /> : notes.length ? (
        <ul className="pt-notes">
          {notes.map((n) => (
            <li key={n.id}>
              <div className="pt-notes-h">
                <b>{n.author_name}</b>
                {n.kind === "scorecard" ? <span className="pt-tag">Interview scorecard</span> : null}
                <span className="pt-small">{ago(n.created_at)}</span>
              </div>
              {n.rating ? <Stars value={n.rating} size={15} /> : null}
              {n.body ? <p>{n.body}</p> : null}
            </li>
          ))}
        </ul>
      ) : <p className="pt-sub">No notes yet. Notes and interview ratings from your team show here.</p>}
    </section>
  )
}
