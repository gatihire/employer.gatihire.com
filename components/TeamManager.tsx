"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

export type Member = { id: string; name: string; email: string; designation: string | null; lastLogin: string | null; you: boolean }

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?"

export default function TeamManager({ members, company }: { members: Member[]; company: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: "", email: "", designation: "" })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)

  const invite = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setErr(null); setMsg(null)
    try {
      const r = await fetch("/api/team", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(j.error || "Couldn't send the invite."); return }
      setMsg(j.mode === "instant"
        ? `${form.name.split(" ")[0]} now has access${j.emailed === false ? ". We couldn't email them, so share the sign-in link yourself." : " and has an email with the sign-in link."}`
        : `Request sent. GatiHire will confirm and add ${form.name.split(" ")[0]} shortly.`)
      setForm({ name: "", email: "", designation: "" }); setOpen(false)
      router.refresh()
    } catch { setErr("You seem to be offline. Try again.") } finally { setBusy(false) }
  }

  const remove = async (m: Member) => {
    setBusy(true); setErr(null); setMsg(null)
    try {
      const r = await fetch(`/api/team/${m.id}`, { method: "DELETE" })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(j.error || "Couldn't remove them."); return }
      setMsg(`${m.name} no longer has access.`); setRemoving(null)
      router.refresh()
    } catch { setErr("You seem to be offline. Try again.") } finally { setBusy(false) }
  }

  return (
    <section className="pt-section" aria-label="Team">
      <div className="pt-section-head">
        <div><h2 className="pt-h2">Team</h2><p className="pt-small">People at {company} who can review candidates and book interviews.</p></div>
        {!open ? <button className="pt-btn primary" onClick={() => { setOpen(true); setMsg(null) }}>Invite a colleague</button> : null}
      </div>

      {open ? (
        <form className="pt-card pt-pad" onSubmit={invite} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="pt-two">
            <label className="pt-field"><span>Name</span><input className="pt-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus /></label>
            <label className="pt-field"><span>Work email</span><input className="pt-input" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@company.com" /></label>
          </div>
          <label className="pt-field"><span>Role <small style={{ fontWeight: 400, color: "var(--mute)" }}>optional</small></span><input className="pt-input" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="e.g. Operations Head" /></label>
          <p className="pt-small">Colleagues on your company email get access right away. Other addresses are confirmed by GatiHire first.</p>
          {err ? <p className="pt-err" role="alert">{err}</p> : null}
          <div style={{ display: "flex", gap: 8 }}>
            <button className="pt-btn primary" disabled={busy}>{busy ? "Sending…" : "Send invite"}</button>
            <button type="button" className="pt-btn ghost" onClick={() => { setOpen(false); setErr(null) }}>Cancel</button>
          </div>
        </form>
      ) : null}
      {msg ? <div className="pt-banner ok" role="status">{msg}</div> : null}
      {!open && err ? <p className="pt-err" role="alert">{err}</p> : null}

      <ul className="pt-list">
        {members.map((m) => (
          <li key={m.id} className="pt-person">
            <span className="av" aria-hidden>{initials(m.name)}</span>
            <div style={{ minWidth: 0 }}>
              <div className="nm">{m.name}{m.you ? <span className="pt-tag">You</span> : null}</div>
              <div className="em">{[m.designation, m.email].filter(Boolean).join(" · ")}</div>
              <div className="pt-small">{m.lastLogin ? `Last signed in ${m.lastLogin}` : "Hasn't signed in yet"}</div>
            </div>
            {m.you || members.length <= 1 ? <span /> : removing === m.id ? (
              <div style={{ display: "flex", gap: 6 }}>
                <button className="pt-btn sm danger" disabled={busy} onClick={() => remove(m)}>Remove</button>
                <button className="pt-btn sm ghost" onClick={() => setRemoving(null)}>Keep</button>
              </div>
            ) : <button className="pt-btn sm ghost" onClick={() => setRemoving(m.id)}>Remove</button>}
          </li>
        ))}
      </ul>
    </section>
  )
}
