"use client"

export default function SignOutButton() {
  return (
    <button className="pt-btn sm ghost" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }).catch(() => {}); window.location.href = "/login" }}>
      Sign out
    </button>
  )
}
