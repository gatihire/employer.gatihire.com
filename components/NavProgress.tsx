"use client"

import { usePathname, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"

/**
 * Thin progress bar at the top while the next page loads, so every click
 * gets instant feedback. Starts on any same-site link click; ends when the
 * URL changes.
 */
export default function NavProgress() {
  const path = usePathname()
  const search = useSearchParams()
  const [on, setOn] = useState(false)
  const [w, setW] = useState(0)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    const start = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as HTMLElement)?.closest?.("a") as HTMLAnchorElement | null
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return
      const url = new URL(a.href, location.href)
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return
      setOn(true); setW(12)
      if (timer.current) clearInterval(timer.current)
      timer.current = setInterval(() => setW((x) => (x < 85 ? x + (90 - x) * 0.08 : x)), 120)
    }
    document.addEventListener("click", start, true)
    return () => document.removeEventListener("click", start, true)
  }, [])

  useEffect(() => {
    if (!on) return
    if (timer.current) clearInterval(timer.current)
    setW(100)
    const t = setTimeout(() => { setOn(false); setW(0) }, 220)
    return () => clearTimeout(t)
  }, [path, search]) // eslint-disable-line react-hooks/exhaustive-deps

  return <div className="pt-progress" aria-hidden style={{ width: `${w}%`, opacity: on ? 1 : 0 }} />
}
