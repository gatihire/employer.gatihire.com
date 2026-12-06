"use client"

import { Icon } from "./Icon"

export default function SignOutButton({ compact = false }: { compact?: boolean }) {
  const out = async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); window.location.href = "/login" }
  return compact
    ? <button className="pt-iconbtn" onClick={out} aria-label="Sign out" title="Sign out"><Icon name="logout" /></button>
    : <button className="pt-btn sm ghost" onClick={out}>Sign out</button>
}
