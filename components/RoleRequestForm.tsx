"use client"

import Link from "next/link"
import { useState } from "react"

const field = { display: "flex", flexDirection: "column" as const, gap: 6 }

export default function RoleRequestForm() {
  const [f, setF] = useState({ title: "", city: "", openings: "1", expMin: "", expMax: "", salaryMin: "", salaryMax: "", skills: "", about: "", urgent: false })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      const r = await fetch("/api/roles/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(j.error || "Couldn't send the request."); return }
      setDone(f.title)
    } catch { setErr("You seem to be offline. Try again.") } finally { setBusy(false) }
  }

  if (done) {
    return (
      <div className="pt-card pt-pad" style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 640 }}>
        <div className="pt-banner ok" role="status">Request sent for <b>&nbsp;{done}</b>.</div>
        <p style={{ color: "var(--ink2)" }}>Your GatiHire team will review it, confirm the details with you if needed, and start sourcing. You&apos;ll see it under Roles, and we&apos;ll email you when the first candidates are ready.</p>
        <div style={{ display: "flex", gap: 8 }}>
          <Link className="pt-btn primary" href="/roles">Back to roles</Link>
          <button className="pt-btn ghost" onClick={() => { setDone(null); setF({ ...f, title: "", about: "", skills: "" }) }}>Request another</button>
        </div>
      </div>
    )
  }

  return (
    <form className="pt-card pt-pad" onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 720 }}>
      <div className="pt-two">
        <label style={field} className="pt-field"><span>Role title</span><input className="pt-input" required value={f.title} onChange={set("title")} placeholder="e.g. Fleet Manager" autoFocus /></label>
        <label style={field} className="pt-field"><span>City / location</span><input className="pt-input" required value={f.city} onChange={set("city")} placeholder="e.g. Pune" /></label>
      </div>
      <div className="pt-two">
        <label style={field} className="pt-field"><span>Openings</span><input className="pt-input" type="number" min={1} max={500} value={f.openings} onChange={set("openings")} /></label>
        <div style={field} className="pt-field">
          <span>Experience (years)</span>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}><input className="pt-input" type="number" min={0} max={40} value={f.expMin} onChange={set("expMin")} placeholder="Min" /><span className="pt-small">to</span><input className="pt-input" type="number" min={0} max={50} value={f.expMax} onChange={set("expMax")} placeholder="Max" /></div>
        </div>
      </div>
      <div style={field} className="pt-field">
        <span>Salary per month (₹) <small style={{ fontWeight: 400, color: "var(--mute)" }}>optional</small></span>
        <div style={{ display: "flex", gap: 8, alignItems: "center", maxWidth: 420 }}><input className="pt-input" inputMode="numeric" value={f.salaryMin} onChange={set("salaryMin")} placeholder="Min, e.g. 25000" /><span className="pt-small">to</span><input className="pt-input" inputMode="numeric" value={f.salaryMax} onChange={set("salaryMax")} placeholder="Max, e.g. 40000" /></div>
      </div>
      <label style={field} className="pt-field"><span>Must-have skills <small style={{ fontWeight: 400, color: "var(--mute)" }}>comma separated</small></span><input className="pt-input" value={f.skills} onChange={set("skills")} placeholder="e.g. Route planning, Team handling, Excel" /></label>
      <label style={field} className="pt-field"><span>About the role <small style={{ fontWeight: 400, color: "var(--mute)" }}>optional</small></span><textarea className="pt-textarea" rows={4} value={f.about} onChange={set("about")} placeholder="Responsibilities, shift, team size, anything we should know" /></label>
      <label style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 14 }}><input type="checkbox" checked={f.urgent} onChange={(e) => setF({ ...f, urgent: e.target.checked })} style={{ width: 16, height: 16, accentColor: "var(--accent)" }} />This is urgent</label>
      {err ? <p className="pt-err" role="alert">{err}</p> : null}
      <div style={{ display: "flex", gap: 8 }}>
        <button className="pt-btn primary lg" disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
        <Link className="pt-btn ghost lg" href="/roles">Cancel</Link>
      </div>
      <p className="pt-small">Your GatiHire team reviews every request before anything is published.</p>
    </form>
  )
}
