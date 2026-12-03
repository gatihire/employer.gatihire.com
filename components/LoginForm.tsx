"use client"

import { useEffect, useRef, useState } from "react"

export default function LoginForm({ defaultEmail, next }: { defaultEmail: string; next: string }) {
  const [step, setStep] = useState<"email" | "code">("email")
  const [email, setEmail] = useState(defaultEmail)
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [noAccess, setNoAccess] = useState(false)
  const [resendIn, setResendIn] = useState(0)
  const codeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (step === "code") codeRef.current?.focus()
  }, [step])
  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])

  const requestCode = async () => {
    setBusy(true); setError(null); setNoAccess(false)
    try {
      const res = await fetch("/api/auth/request-code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error || "Something went wrong. Try again."); setNoAccess(!!data.noAccess); return }
      setStep("code"); setCode(""); setResendIn(45)
    } catch {
      setError("You seem to be offline. Check your connection and try again.")
    } finally { setBusy(false) }
  }

  const verify = async (value: string) => {
    setBusy(true); setError(null)
    try {
      const res = await fetch("/api/auth/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, code: value }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error || "That code didn't work."); if (data.reason === "too_many" || data.reason === "expired") setCode(""); return }
      window.location.href = next
    } catch {
      setError("You seem to be offline. Check your connection and try again.")
    } finally { setBusy(false) }
  }

  return (
    <div className="pt-login-card">
      {step === "email" ? (
        <form onSubmit={(e) => { e.preventDefault(); if (email.trim()) requestCode() }} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <h1 className="pt-h1" style={{ fontSize: 20 }}>Sign in to review candidates</h1>
            <p className="pt-sub" style={{ marginTop: 6 }}>Enter the email address registered with GatiHire (company or Gmail). We'll send you a 6-digit code — no password needed.</p>
          </div>
          <label className="pt-label" htmlFor="email">Work email</label>
          <input id="email" className="pt-input" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
          {error ? <p className={noAccess ? "pt-sub" : "pt-err"} role="alert" style={noAccess ? { color: "var(--pt-text2)" } : undefined}>{error}</p> : null}
          <button className="pt-btn dark" type="submit" disabled={busy} style={{ height: 42 }}>{busy ? "Sending…" : "Send code"}</button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (code.length === 6) verify(code) }} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <h1 className="pt-h1" style={{ fontSize: 20 }}>Check your email</h1>
            <p className="pt-sub" style={{ marginTop: 6 }}>We sent a 6-digit code to <strong style={{ color: "var(--pt-text)" }}>{email}</strong>. It expires in 10 minutes.</p>
          </div>
          <label className="pt-label" htmlFor="code">Code</label>
          <input
            id="code" ref={codeRef} className="pt-input pt-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(v); if (v.length === 6) verify(v) }}
            aria-describedby="code-help"
          />
          {error ? <p className="pt-err" role="alert">{error}</p> : null}
          <button className="pt-btn dark" type="submit" disabled={busy || code.length !== 6} style={{ height: 42 }}>{busy ? "Checking…" : "Sign in"}</button>
          <div id="code-help" style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
            <button type="button" className="pt-btn sm ghost" onClick={() => { setStep("email"); setError(null) }}>Use another email</button>
            <button type="button" className="pt-btn sm ghost" disabled={resendIn > 0 || busy} onClick={requestCode}>{resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}</button>
          </div>
          <p className="pt-sub" style={{ fontSize: 12 }}>You'll stay signed in on this device for 30 days.</p>
        </form>
      )}
    </div>
  )
}
