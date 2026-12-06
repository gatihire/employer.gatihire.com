"use client"

import { useEffect, useState } from "react"

/** Collapse / expand the sidebar. Remembered in a cookie so the server renders it right (no flash). */
export default function NavToggle({ initial }: { initial: boolean }) {
  const [min, setMin] = useState(initial)
  useEffect(() => {
    document.querySelector(".pt-app")?.classList.toggle("nav-min", min)
    document.cookie = `emp_nav=${min ? "min" : "full"}; path=/; max-age=31536000; samesite=lax`
  }, [min])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") { e.preventDefault(); setMin((m) => !m) }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  return (
    <button className="pt-navtoggle" onClick={() => setMin((m) => !m)} aria-label={min ? "Expand sidebar" : "Collapse sidebar"} title={`${min ? "Expand" : "Collapse"} sidebar (Ctrl+\\)`} aria-expanded={!min}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M9 4v16" />
        <path d={min ? "m13 10 2 2-2 2" : "m15 10-2 2 2 2"} />
      </svg>
    </button>
  )
}
