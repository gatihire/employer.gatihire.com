"use client"

import { useState } from "react"
import { PAUSE_REASONS, stateLabel, type RoleState, type RoleStateKind } from "@/lib/roleState"

const TONE: Record<RoleStateKind, string> = { active: "ok", paused: "you", filled: "gh" }

export default function RoleStateControl({ jobId, initial }: { jobId: string; initial: RoleState }) {
  const [cur, setCur] = useState(initial)
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ state: initial.state, reason: initial.reason || "", headcount: initial.headcount ? String(initial.headcount) : "", hired: initial.hired ? String(initial.hired) : "" })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const save = async () => {
    setBusy(true); setErr(null)
    try {
      const r = await fetch(`/api/roles/${jobId}/state`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(j.error || "Couldn't save."); return }
      setCur({ state: f.state, reason: f.reason || null, headcount: f.headcount ? Number(f.headcount) : null, hired: f.hired ? Number(f.hired) : null, updatedAt: new Date().toISOString() })
      setOpen(false)
    } catch { setErr("You seem to be offline. Try again.") } finally { setBusy(false) }
  }

  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <button className={`pt-rolestate ${TONE[cur.state]}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className={`pt-status ${TONE[cur.state]}`}>{stateLabel(cur)}</span><span aria-hidden>▾</span>
      </button>
      {open ? (
        <div className="pt-rolestate-pop" role="dialog" aria-label="Role status">
          <div className="pt-chips">
            {(["active", "paused", "filled"] as RoleStateKind[]).map((s) => (
              <button key={s} className="pt-chip sm" aria-pressed={f.state === s} onClick={() => setF({ ...f, state: s })}>{s === "active" ? "Active" : s === "paused" ? "Paused" : "Filled"}</button>
            ))}
          </div>
          {f.state === "paused" ? (
            <div className="pt-field"><span>Why?</span><div className="pt-chips">{PAUSE_REASONS.map((r) => <button key={r.id} className="pt-chip sm" aria-pressed={f.reason === r.id} onClick={() => setF({ ...f, reason: r.id })}>{r.label}</button>)}</div></div>
          ) : null}
          {f.state === "filled" ? (
            <label className="pt-field"><span>How many did you hire?</span><input className="pt-input" type="number" min={0} max={500} value={f.hired} onChange={(e) => setF({ ...f, hired: e.target.value })} placeholder="1" /></label>
          ) : null}
          {f.state === "active" ? (
            <label className="pt-field"><span>How many people are you hiring? <small style={{ fontWeight: 400, color: "var(--mute)" }}>optional</small></span><input className="pt-input" type="number" min={1} max={500} value={f.headcount} onChange={(e) => setF({ ...f, headcount: e.target.value })} placeholder="e.g. 3" /></label>
          ) : null}
          <p className="pt-small">{f.state === "paused" ? "We'll stop sending new candidates until you resume." : f.state === "filled" ? "We'll stop sourcing for this role. Candidates already shared stay here." : "Your GatiHire team is told about any change."}</p>
          {err ? <p className="pt-err" role="alert">{err}</p> : null}
          <div style={{ display: "flex", gap: 8 }}>
            <button className="pt-btn sm primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
            <button className="pt-btn sm ghost" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
