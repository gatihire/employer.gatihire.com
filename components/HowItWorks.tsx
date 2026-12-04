"use client"

import { useEffect, useState } from "react"

/** First-visit explainer; dismissed per device. */
export default function HowItWorks() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    try { setShow(localStorage.getItem("emp_how") !== "1") } catch { setShow(true) }
  }, [])
  if (!show) return null
  return (
    <section className="pt-card pt-how" aria-label="How this works">
      <div><b>1. Review</b><span>Each candidate shows why we picked them: CV match, what they told us, and their screening call.</span></div>
      <div><b>2. Interview</b><span>Pick a few times that suit you. We confirm one with the candidate and send you the invite.</span></div>
      <div><b>3. Decide</b><span>After each interview, tell us: next round, offer, or not selected — with a reason.</span></div>
      <button className="pt-btn sm ghost" onClick={() => { try { localStorage.setItem("emp_how", "1") } catch {}; setShow(false) }} aria-label="Dismiss">Got it</button>
    </section>
  )
}
