"use client"

import { useCallback, useRef, useState } from "react"
import type { ClientCard } from "@/lib/card/client-card"

/**
 * Full candidate cards, fetched on demand and kept for the session.
 * `prefetch` is called on hover/focus so the panel usually opens instantly.
 */
export function useCardCache() {
  const cards = useRef(new Map<string, ClientCard>())
  const inflight = useRef(new Map<string, Promise<ClientCard | null>>())
  const [, force] = useState(0)

  const load = useCallback((id: string): Promise<ClientCard | null> => {
    const have = cards.current.get(id)
    if (have) return Promise.resolve(have)
    const running = inflight.current.get(id)
    if (running) return running
    const p = fetch(`/api/candidates/${id}/card`)
      .then(async (res) => {
        if (res.status === 401) { window.location.href = "/login"; return null }
        const j = await res.json().catch(() => ({}))
        if (!res.ok || !j.card) return null
        cards.current.set(id, j.card as ClientCard)
        force((n) => n + 1)
        return j.card as ClientCard
      })
      .catch(() => null)
      .finally(() => inflight.current.delete(id))
    inflight.current.set(id, p)
    return p
  }, [])

  const get = useCallback((id: string | null) => (id ? cards.current.get(id) || null : null), [])
  const forget = useCallback((id: string) => { cards.current.delete(id) }, [])

  return { load, prefetch: load, get, forget }
}
