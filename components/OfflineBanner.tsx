"use client"

import { useEffect, useState } from "react"

export default function OfflineBanner() {
  const [offline, setOffline] = useState(false)
  useEffect(() => {
    const on = () => setOffline(!navigator.onLine)
    on()
    window.addEventListener("online", on)
    window.addEventListener("offline", on)
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", on) }
  }, [])
  if (!offline) return null
  return <div className="pt-offline" role="status">You're offline. Changes won't save until you reconnect.</div>
}
