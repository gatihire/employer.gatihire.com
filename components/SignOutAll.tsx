"use client"

import { useState } from "react"

export default function SignOutAll() {
  const [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!sure) return <button className="pt-btn sm" onClick={() => setSure(true)}>Sign out on all devices</button>
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <span className="pt-small">This signs you out here too.</span>
      <button className="pt-btn sm danger" disabled={busy} onClick={async () => { setBusy(true); await fetch("/api/auth/signout-all", { method: "POST" }).catch(() => {}); window.location.href = "/login" }}>Sign out everywhere</button>
      <button className="pt-btn sm ghost" onClick={() => setSure(false)}>Cancel</button>
    </div>
  )
}
