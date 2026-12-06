"use client"

import { useEffect, useRef, useState } from "react"

export default function LoginForm({ defaultEmail, next }: { defaultEmail: string; next: string }) {
  const [step, setStep] = useState<"email" | "code">("email")
  const [email, setEmail] = useState(defaultEmail)
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [noAccess, setNoAccess] = useState(false)
  const [resendIn, setResendIn] = useState(0)
  const boxes = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (step === "code") boxes.current[0]?.focus()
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
      setStep("code"); setDigits(Array(6).fill("")); setResendIn(45)
    } catch {
      setError("You seem to be offline. Check your connection and try again.")
    } finally { setBusy(false) }
  }

  const verify = async (value: string) => {
    setBusy(true); setError(null)
    try {
      const res = await fetch("/api/auth/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, code: value }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || "That code didn't work.")
        setDigits(Array(6).fill("")); boxes.current[0]?.focus()
        return
      }
      window.location.href = next
    } catch {
      setError("You seem to be offline. Check your connection and try again.")
    } finally { setBusy(false) }
  }

  /** Typing, pasting a whole code, or deleting across the six boxes. */
  const put = (i: number, raw: string) => {
    const v = raw.replace(/\D/g, "")
    if (!v) { const d = [...digits]; d[i] = ""; setDigits(d); return }
    const d = [...digits]
    for (let k = 0; k < v.length && i + k < 6; k++) d[i + k] = v[k]
    setDigits(d)
    const nextBox = Math.min(i + v.length, 5)
    boxes.current[nextBox]?.focus()
    const code = d.join("")
    if (code.length === 6 && !busy) verify(code)
  }

  return step === "email" ? (
    <form onSubmit={(e) => { e.preventDefault(); if (email.trim()) requestCode() }} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <h1>Sign in</h1>
        <p className="pt-sub">Use the email GatiHire has on file for you.</p>
      </div>
      <label className="pt-field">
        <span>Work email</span>
        <input id="email" className="pt-input" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" style={{ height: 44 }} />
      </label>
      {error ? <p className={noAccess ? "pt-sub" : "pt-err"} role="alert" style={noAccess ? { color: "var(--ink2)" } : undefined}>{error}</p> : null}
      <button className="pt-btn primary lg" type="submit" disabled={busy}>{busy ? "Sending code…" : "Continue"}</button>
    </form>
  ) : (
    <form onSubmit={(e) => { e.preventDefault(); const c = digits.join(""); if (c.length === 6) verify(c) }} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <h1>Check your email</h1>
        <p className="pt-sub">Enter the 6-digit code sent to <strong style={{ color: "var(--ink)" }}>{email}</strong>.</p>
      </div>
      <div className="pt-otp" role="group" aria-label="6-digit code">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => { boxes.current[i] = el }}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            aria-label={`Digit ${i + 1}`}
            value={d}
            maxLength={i === 0 ? 6 : 1}
            onChange={(e) => put(i, e.target.value)}
            onPaste={(e) => { e.preventDefault(); put(i, e.clipboardData.getData("text")) }}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !digits[i] && i > 0) boxes.current[i - 1]?.focus()
              if (e.key === "ArrowLeft" && i > 0) boxes.current[i - 1]?.focus()
              if (e.key === "ArrowRight" && i < 5) boxes.current[i + 1]?.focus()
            }}
          />
        ))}
      </div>
      {error ? <p className="pt-err" role="alert">{error}</p> : null}
      <button className="pt-btn primary lg" type="submit" disabled={busy || digits.join("").length !== 6}>{busy ? "Signing in…" : "Sign in"}</button>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <button type="button" className="pt-btn sm ghost" onClick={() => { setStep("email"); setError(null) }}>Use a different email</button>
        <button type="button" className="pt-btn sm ghost" disabled={resendIn > 0 || busy} onClick={requestCode}>{resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}</button>
      </div>
    </form>
  )
}
