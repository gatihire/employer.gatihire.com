"use client"

import { useState } from "react"
import CopyField from "./CopyField"

type Prefs = { new_candidates: boolean; reminders: boolean }

const ROWS: { key: keyof Prefs; label: string; help: string }[] = [
  { key: "new_candidates", label: "New candidates", help: "When GatiHire shares or updates a candidate." },
  { key: "reminders", label: "Reminders", help: "When candidates have been waiting for your review." },
]

export function EmailPrefs({ initial }: { initial: Prefs }) {
  const [p, setP] = useState(initial)
  const [err, setErr] = useState<string | null>(null)
  const flip = async (k: keyof Prefs) => {
    const next = { ...p, [k]: !p[k] }
    setP(next); setErr(null)
    const r = await fetch("/api/account/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [k]: next[k] }) }).catch(() => null)
    if (!r || !r.ok) { setP(p); setErr("Couldn't save. Try again.") }
  }
  return (
    <div className="pt-card">
      <ul className="pt-prefs">
        {ROWS.map((r) => (
          <li key={r.key}>
            <div><div className="pt-strong">{r.label}</div><div className="pt-small">{r.help}</div></div>
            <button className="pt-switch" role="switch" aria-checked={p[r.key]} aria-label={r.label} onClick={() => flip(r.key)}><span /></button>
          </li>
        ))}
        <li><div><div className="pt-strong">Interviews</div><div className="pt-small">Confirmations, changes and calendar invites. Always on.</div></div><span className="pt-small">On</span></li>
      </ul>
      {err ? <p className="pt-err" role="alert" style={{ padding: "0 18px 14px" }}>{err}</p> : null}
    </div>
  )
}

export function CalendarFeed({ url }: { url: string }) {
  return (
    <div className="pt-card pt-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <p className="pt-small" style={{ color: "var(--ink2)" }}>Every confirmed interview appears in your calendar automatically. In Google Calendar choose <b>Other calendars → From URL</b>; in Outlook, <b>Add calendar → Subscribe from web</b>.</p>
      <CopyField oneLine value={url} label="Calendar link" icon="calendar" actions={[{ href: url.replace(/^https:/, "webcal:"), label: "Open in calendar app", icon: "calendar" }]} />
      <p className="pt-small">Keep this link private. Signing out on all devices turns it off.</p>
    </div>
  )
}
