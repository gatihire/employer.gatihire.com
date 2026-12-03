"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { BoardCandidate, BoardData } from "@/lib/data"
import { ALLOWED_MOVES, COLUMNS, STAGE_LABEL, canMove, type Stage } from "@/lib/stages"
import { factValue, noticeDays } from "@/lib/summary"
import TopBar from "./TopBar"
import ProfilePanel, { STATUS_TONE, interviewLine } from "./ProfilePanel"
import MoveDialog from "./MoveDialog"
import { useCardCache } from "./useCardCache"

type Pending = { ids: string[]; to: Stage }
type Sort = "best" | "newest" | "notice"
type Filter = "new" | "updated" | "call" | "strong"

const VERDICT_SHORT: Record<string, { label: string; tone: string }> = {
  strong_fit: { label: "Strong", tone: "ok" },
  good_fit: { label: "Good", tone: "ok" },
  possible_fit: { label: "Possible", tone: "warn" },
  not_fit: { label: "Weak", tone: "bad" },
}
const MOVE_LABEL: Partial<Record<Stage, string>> = {
  interview_r1: "Move to interview",
  interview_r2: "Move to Interview R2",
  offer: "Move to Offer",
  on_hold: "Hold",
  rejected: "Reject",
}

function ago(iso: string | null) {
  if (!iso) return ""
  const m = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`
}

function useIsPhone() {
  const [phone, setPhone] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 720px)")
    const on = () => setPhone(mq.matches)
    on()
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])
  return phone
}

function isNew(c: BoardCandidate, lastSeenAt: string | null) {
  if (c.viewedAt) return false
  return !lastSeenAt || c.sharedAt > lastSeenAt
}

// ── card ────────────────────────────────────────────────────────────────────

function MoveMenu({ c, onPick, onClose }: { c: BoardCandidate; onPick: (to: Stage) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("button")?.focus()
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) onClose() }
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    document.addEventListener("mousedown", close)
    window.addEventListener("keydown", esc)
    return () => { document.removeEventListener("mousedown", close); window.removeEventListener("keydown", esc) }
  }, [onClose])
  const moves = ALLOWED_MOVES[c.status] || []
  return (
    <div className="pt-menu" role="menu" ref={ref} onClick={(e) => e.stopPropagation()}>
      {moves.map((m) => (
        <button key={m} role="menuitem" className={m === "rejected" ? "danger" : ""} onClick={() => { onClose(); onPick(m) }}>{MOVE_LABEL[m] || STAGE_LABEL[m]}</button>
      ))}
    </div>
  )
}

function Card({
  c, lastSeenAt, active, selected, menuOpen, onOpen, onToggle, onMenu, onPick, onHover, dragProps,
}: {
  c: BoardCandidate; lastSeenAt: string | null; active: boolean; selected: boolean; menuOpen: boolean
  onOpen: () => void; onToggle: () => void; onMenu: (open: boolean) => void; onPick: (to: Stage) => void; onHover: () => void
  dragProps: Record<string, unknown>
}) {
  const s = c.summary
  const v = s.verdict ? VERDICT_SHORT[s.verdict] : null
  const notice = factValue(s, "Notice period")
  const ctc = factValue(s, "Expected CTC")
  const iv = interviewLine(c)
  const canAct = c.status !== "withdrawn" && (ALLOWED_MOVES[c.status] || []).length > 0
  const evid = s.evidence.filter((e) => e.status !== "not_asked").slice(0, 6)
  return (
    <div
      role="button"
      tabIndex={0}
      className={`pt-kcard${c.status === "withdrawn" ? " muted" : ""}`}
      aria-current={active}
      onClick={onOpen}
      onMouseEnter={onHover}
      onFocus={onHover}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen() } }}
      {...dragProps}
    >
      {canAct ? <input type="checkbox" checked={selected} onClick={(e) => e.stopPropagation()} onChange={onToggle} aria-label={`Select ${s.headline.name}`} /> : null}
      <div className="pt-kname">
        <span>{s.headline.name}</span>
        {canAct ? (
          <button className="pt-kmore" aria-label={`Move ${s.headline.name}`} aria-haspopup="menu" aria-expanded={menuOpen} onClick={(e) => { e.stopPropagation(); onMenu(!menuOpen) }}>⋯</button>
        ) : null}
      </div>
      <div className="pt-kmeta">{[s.headline.current_role, s.headline.current_company].filter(Boolean).join(" · ") || "—"}</div>
      <div className="pt-kmeta mono">{[s.headline.experience_years != null ? `${s.headline.experience_years} yrs` : null, notice ? `${notice} notice` : null, ctc ? `exp. ${ctc}` : null].filter(Boolean).join(" · ")}</div>
      {iv ? <div className="pt-kiv">{iv}</div> : null}
      <div className="pt-ktags">
        {isNew(c, lastSeenAt) ? <span className="pt-tag">New</span> : null}
        {c.updatedAt ? <span className="pt-tag info">Updated</span> : null}
        {c.status === "on_hold" ? <span className="pt-tag plain">On hold</span> : null}
        {c.status === "withdrawn" ? <span className="pt-tag plain">No longer available</span> : null}
        {v ? <span className={`pt-pill ${v.tone}`} style={{ height: 19, fontSize: 10.5 }}>{v.label}</span> : !s.call_available ? <span className="pt-tag plain">CV only</span> : null}
        {evid.length ? <span className="pt-dots" title="Requirements checked on the call">{evid.map((e, i) => <span key={i} className={`pt-dot ${e.status}`} />)}</span> : null}
      </div>
      {c.decidedBy && c.status !== "pending" ? <div className="pt-kby">{c.decidedBy.split(" ")[0]} · {ago(c.decidedAt)}</div> : null}
      {menuOpen ? <MoveMenu c={c} onPick={onPick} onClose={() => onMenu(false)} /> : null}
    </div>
  )
}

// ── board ───────────────────────────────────────────────────────────────────

export default function Board({ initial, initialOpen, viewer }: { initial: BoardData; initialOpen: string | null; viewer: { name: string; clientName: string } }) {
  const [data, setData] = useState(initial)
  const [view, setView] = useState<"kanban" | "table">("kanban")
  const [phoneCol, setPhoneCol] = useState("shortlisted")
  const [openId, setOpenId] = useState<string | null>(initialOpen && initial.candidates.some((c) => c.id === initialOpen) ? initialOpen : null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<{ text: string; undoId?: string; until?: number } | null>(null)
  const [now, setNow] = useState(Date.now())
  const [q, setQ] = useState("")
  const [filters, setFilters] = useState<Set<Filter>>(new Set())
  const [sort, setSort] = useState<Sort>("best")
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropCol, setDropCol] = useState<string | null>(null)
  const [live, setLive] = useState("")
  const isPhone = useIsPhone()
  const cards = useCardCache()

  // Remembered per device.
  useEffect(() => {
    try {
      const v = localStorage.getItem("emp_view"); if (v === "table" || v === "kanban") setView(v)
      const s = localStorage.getItem("emp_sort"); if (s === "best" || s === "newest" || s === "notice") setSort(s)
    } catch {}
  }, [])
  const persist = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch {} }

  // Deep link: ?c=<id> opens a candidate; Back closes it.
  useEffect(() => {
    const onPop = () => setOpenId(new URL(window.location.href).searchParams.get("c"))
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])
  const openCandidate = useCallback((id: string | null, push = true) => {
    setOpenId(id)
    const url = new URL(window.location.href)
    if (id) url.searchParams.set("c", id); else url.searchParams.delete("c")
    if (push) window.history.pushState(null, "", url); else window.history.replaceState(null, "", url)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/roles/${data.jobId}`, { cache: "no-store" })
      if (res.status === 401) { window.location.href = "/login"; return }
      const j = await res.json()
      if (res.ok && j.board) setData((d) => ({ ...j.board, lastSeenAt: d.lastSeenAt }))
    } catch {}
  }, [data.jobId])

  // Undo countdown.
  useEffect(() => {
    if (!toast?.until) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [toast?.until])
  useEffect(() => {
    if (!toast) return
    const ms = toast.until ? Math.max(0, toast.until - Date.now()) : 4500
    const t = setTimeout(() => setToast(null), Math.min(ms, toast.until ? 60_000 : 4500))
    return () => clearTimeout(t)
  }, [toast])

  const byId = useMemo(() => new Map(data.candidates.map((c) => [c.id, c])), [data.candidates])

  // Search / filter / sort.
  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let list = data.candidates.filter((c) => {
      const s = c.summary
      if (needle) {
        const hay = [s.headline.name, s.headline.current_role, s.headline.current_company, s.headline.location, ...(s.skills || [])].filter(Boolean).join(" ").toLowerCase()
        if (!hay.includes(needle)) return false
      }
      if (filters.has("new") && !isNew(c, data.lastSeenAt)) return false
      if (filters.has("updated") && !c.updatedAt) return false
      if (filters.has("call") && !s.call_available) return false
      if (filters.has("strong") && !(s.verdict === "strong_fit" || s.verdict === "good_fit")) return false
      return true
    })
    if (sort === "newest") list = [...list].sort((a, b) => b.sharedAt.localeCompare(a.sharedAt))
    else if (sort === "notice") list = [...list].sort((a, b) => noticeDays(factValue(a.summary, "Notice period")) - noticeDays(factValue(b.summary, "Notice period")))
    return list
  }, [data, q, filters, sort])

  const open = openId ? byId.get(openId) || null : null
  const openIdx = open ? visible.findIndex((c) => c.id === open.id) : -1

  // Load the open card; mark it viewed.
  useEffect(() => {
    if (!open) return
    void cards.load(open.id)
    if (!open.viewedAt) {
      void fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "card_viewed", shareCandidateId: open.id }) }).catch(() => {})
      setData((d) => ({ ...d, candidates: d.candidates.map((x) => (x.id === open.id ? { ...x, viewedAt: new Date().toISOString() } : x)) }))
    }
    // Prefetch neighbours for instant previous / next.
    const n = visible[openIdx + 1]; const p = visible[openIdx - 1]
    if (n) void cards.prefetch(n.id)
    if (p) void cards.prefetch(p.id)
  }, [open?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const toggleFilter = (f: Filter) => setFilters((s) => { const n = new Set(s); n.has(f) ? n.delete(f) : n.add(f); return n })

  const askMove = (ids: string[], to: Stage) => {
    const movable = ids.filter((id) => { const c = byId.get(id); return c && canMove(c.status, to) })
    if (!movable.length) { setToast({ text: `That move isn't available for ${ids.length > 1 ? "these candidates" : "this candidate"}.` }); return }
    setError(null)
    setPending({ ids: movable, to })
  }

  // Optimistic: the card moves now; on failure it moves back and says why.
  const submitMove = async (v: { reason: string | null; note: string; slots: { start: string }[] }) => {
    if (!pending) return
    const { ids, to } = pending
    const before = new Map(ids.map((id) => [id, byId.get(id)!]))
    const stamp = new Date().toISOString()
    setBusy(true)
    setError(null)
    setData((d) => ({ ...d, candidates: d.candidates.map((c) => (before.has(c.id) ? { ...c, status: to, decidedAt: stamp, decidedBy: viewer.name, reason: v.reason, note: v.note || null, undoUntil: new Date(Date.now() + 600_000).toISOString() } : c)) }))
    setPending(null)
    setSelected(new Set())
    try {
      const single = ids.length === 1
      const res = single
        ? await fetch(`/api/candidates/${ids[0]}/move`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to, reason: v.reason, note: v.note || null, slots: v.slots, expected: before.get(ids[0])!.status }) })
        : await fetch(`/api/candidates/bulk`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, to, reason: v.reason, note: v.note || null }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.error || "Couldn't save that change.")
      const label = to === "rejected" ? "Rejected" : to === "on_hold" ? "On hold" : `Moved to ${STAGE_LABEL[to]}`
      if (single) {
        const name = before.get(ids[0])!.summary.headline.name.split(" ")[0]
        setToast({ text: `${label}: ${name}. GatiHire has been told.`, undoId: ids[0], until: Date.parse(j.undoUntil || "") || Date.now() + 600_000 })
        setLive(`${name} ${label.toLowerCase()}`)
      } else {
        setToast({ text: `${label}: ${j.moved} candidate${j.moved === 1 ? "" : "s"}${j.failed ? ` · ${j.failed} couldn't be moved` : ""}. GatiHire has been told.` })
        setLive(`${j.moved} candidates ${label.toLowerCase()}`)
      }
      void refresh()
    } catch (e: any) {
      // Roll back exactly what we changed.
      setData((d) => ({ ...d, candidates: d.candidates.map((c) => before.get(c.id) || c) }))
      setToast({ text: `${e?.message || "Couldn't save that change."} Nothing was changed.` })
      void refresh()
    } finally {
      setBusy(false)
    }
  }

  const undo = async (id: string) => {
    setToast(null)
    const res = await fetch(`/api/candidates/${id}/undo`, { method: "POST" })
    const j = await res.json().catch(() => ({}))
    setToast({ text: res.ok ? "Undone." : j.error || "Couldn't undo." })
    await refresh()
  }

  const onDrop = (colId: string) => {
    setDropCol(null)
    if (!dragId) return
    const c = byId.get(dragId)
    setDragId(null)
    const col = COLUMNS.find((x) => x.id === colId)
    if (!c || !col || col.stages.includes(c.status)) return
    const to = col.stages.find((s) => s !== "withdrawn" && canMove(c.status, s))
    if (to) askMove([c.id], to)
    else setToast({ text: `${c.summary.headline.name.split(" ")[0]} can't move from ${STAGE_LABEL[c.status]} to ${col.label}.` })
  }

  const selectedList = [...selected].map((id) => byId.get(id)).filter(Boolean) as BoardCandidate[]
  const bulkMoves = useMemo(() => {
    const all: Stage[] = ["interview_r1", "interview_r2", "offer", "on_hold", "rejected"]
    return selectedList.length ? all.filter((to) => selectedList.some((c) => canMove(c.status, to))) : []
  }, [selectedList])

  const counts = useMemo(() => Object.fromEntries(COLUMNS.map((col) => [col.id, visible.filter((c) => col.stages.includes(c.status)).length])), [visible])
  const pendingCount = data.candidates.filter((c) => c.status === "pending").length
  const newCount = data.candidates.filter((c) => isNew(c, data.lastSeenAt)).length
  const undoLeft = toast?.until ? Math.max(0, Math.round((toast.until - now) / 1000)) : 0

  const renderCard = (c: BoardCandidate) => (
    <Card
      key={c.id}
      c={c}
      lastSeenAt={data.lastSeenAt}
      active={openId === c.id}
      selected={selected.has(c.id)}
      menuOpen={menuFor === c.id}
      onOpen={() => openCandidate(c.id)}
      onToggle={() => toggle(c.id)}
      onMenu={(o) => setMenuFor(o ? c.id : null)}
      onPick={(to) => askMove([c.id], to)}
      onHover={() => void cards.prefetch(c.id)}
      dragProps={!isPhone && c.status !== "withdrawn" ? { draggable: true, onDragStart: () => setDragId(c.id), onDragEnd: () => { setDragId(null); setDropCol(null) } } : {}}
    />
  )

  const columnsToShow = isPhone ? COLUMNS.filter((c) => c.id === phoneCol) : COLUMNS

  return (
    <>
      <TopBar clientName={viewer.clientName} viewerName={viewer.name} crumb={<><Link href="/">Roles</Link><span aria-hidden>/</span><b>{data.title}</b></>} />
      <div className="pt-rolebar">
        <div style={{ minWidth: 0, flex: "1 1 220px" }}>
          <h1 style={{ fontWeight: 800, fontSize: 17, letterSpacing: "-0.01em", margin: 0 }}>{data.title}</h1>
          <div className="pt-sub" style={{ fontSize: 12.5 }}>
            {[data.location, `${data.candidates.length} shared`, pendingCount ? `${pendingCount} to review` : null, newCount ? `${newCount} new since your last visit` : null].filter(Boolean).join(" · ")}
          </div>
        </div>
        <div className="pt-tools">
          <input className="pt-search" type="search" placeholder="Search name, company, skill" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search candidates" />
          <div className="pt-chips" role="group" aria-label="Filters">
            {([["new", "New"], ["updated", "Updated"], ["call", "AI call"], ["strong", "Good+ fit"]] as [Filter, string][]).map(([f, l]) => (
              <button key={f} className="pt-chip sm" aria-pressed={filters.has(f)} onClick={() => toggleFilter(f)}>{l}</button>
            ))}
          </div>
          <select className="pt-select" value={sort} onChange={(e) => { setSort(e.target.value as Sort); persist("emp_sort", e.target.value) }} aria-label="Sort">
            <option value="best">Best match</option>
            <option value="newest">Newest shared</option>
            <option value="notice">Shortest notice</option>
          </select>
          {!isPhone ? (
            <div className="pt-seg" role="group" aria-label="View">
              <button aria-pressed={view === "kanban"} onClick={() => { setView("kanban"); persist("emp_view", "kanban") }}>Board</button>
              <button aria-pressed={view === "table"} onClick={() => { setView("table"); persist("emp_view", "table") }}>Table</button>
            </div>
          ) : null}
        </div>
      </div>

      {isPhone && view === "kanban" ? (
        <nav className="pt-stagetabs" aria-label="Stages">
          {COLUMNS.map((col) => (
            <button key={col.id} aria-pressed={phoneCol === col.id} onClick={() => setPhoneCol(col.id)}>
              {col.label} <b>{counts[col.id]}</b>
            </button>
          ))}
        </nav>
      ) : null}

      {data.candidates.length === 0 ? (
        <main className="pt-scroll"><div className="pt-wrap"><div className="pt-empty">No candidates are shared for this role yet.</div></div></main>
      ) : view === "table" && !isPhone ? (
        <main className="pt-tablewrap">
          <table className="pt-table">
            <thead>
              <tr><th style={{ width: 34 }} aria-label="Select" /><th>Candidate</th><th>Stage</th><th>AI call</th><th>CV</th><th>Experience</th><th>Notice</th><th>Expected CTC</th><th>Shared</th></tr>
            </thead>
            <tbody>
              {visible.map((c) => {
                const s = c.summary
                const v = s.verdict ? VERDICT_SHORT[s.verdict] : null
                return (
                  <tr key={c.id} onClick={() => openCandidate(c.id)} onMouseEnter={() => void cards.prefetch(c.id)}>
                    <td onClick={(e) => e.stopPropagation()}>{c.status !== "withdrawn" ? <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} aria-label={`Select ${s.headline.name}`} /> : null}</td>
                    <td><div style={{ fontWeight: 700 }}>{s.headline.name} {isNew(c, data.lastSeenAt) ? <span className="pt-tag">New</span> : null}</div><div className="pt-sub" style={{ fontSize: 12 }}>{[s.headline.current_role, s.headline.current_company].filter(Boolean).join(" · ")}</div></td>
                    <td><span className={`pt-pill ${STATUS_TONE[c.status]}`}>{STAGE_LABEL[c.status]}</span></td>
                    <td>{v ? <span className={`pt-pill ${v.tone}`}>{v.label}</span> : <span className="pt-sub">—</span>}</td>
                    <td className="mono">{s.resume_score ?? "—"}</td>
                    <td className="mono">{s.headline.experience_years != null ? `${s.headline.experience_years} yrs` : "—"}</td>
                    <td>{factValue(s, "Notice period") || "—"}</td>
                    <td className="mono">{factValue(s, "Expected CTC") || "—"}</td>
                    <td className="pt-sub" style={{ fontSize: 12 }}>{new Date(c.sharedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {visible.length === 0 ? <p className="pt-sub" style={{ padding: 16 }}>No candidates match. Clear the search or filters.</p> : null}
        </main>
      ) : (
        <main className={isPhone ? "pt-phonelist" : "pt-kanban"} aria-label="Candidates by stage">
          {columnsToShow.map((col) => {
            const items = visible.filter((c) => col.stages.includes(c.status))
            return (
              <section
                key={col.id}
                className={`pt-col${dropCol === col.id ? " drop" : ""}`}
                aria-label={col.label}
                onDragOver={(e) => { if (dragId) { e.preventDefault(); setDropCol(col.id) } }}
                onDragLeave={() => setDropCol((d) => (d === col.id ? null : d))}
                onDrop={(e) => { e.preventDefault(); onDrop(col.id) }}
              >
                {!isPhone ? <div className="pt-col-head"><span>{col.label}</span><b>{items.length}</b></div> : null}
                <div className="pt-col-body">
                  {items.length === 0 ? (
                    <div className="pt-sub" style={{ fontSize: 12.5, padding: "6px 6px 10px" }}>
                      {q || filters.size ? "No matches here." : col.id === "shortlisted" ? "Everyone here has been reviewed." : isPhone ? `Nobody in ${col.label} yet.` : "Drag a card here, or use ⋯ on a card."}
                    </div>
                  ) : null}
                  {items.map(renderCard)}
                </div>
              </section>
            )
          })}
        </main>
      )}

      {selectedList.length ? (
        <div className="pt-bulk" role="toolbar" aria-label="Selected candidates">
          <span style={{ fontWeight: 700, fontSize: 13 }}>{selectedList.length} selected</span>
          {bulkMoves.map((to) => (
            <button key={to} className={`pt-btn ${to === "rejected" ? "" : "ok"}`} onClick={() => askMove([...selected], to)}>{MOVE_LABEL[to]}</button>
          ))}
          <button className="pt-btn ghost" style={{ color: "inherit" }} onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      ) : null}

      {open ? (
        <ProfilePanel
          c={open}
          card={cards.get(open.id)}
          position={openIdx >= 0 ? `${openIdx + 1} of ${visible.length}` : ""}
          onClose={() => openCandidate(null)}
          onMove={(to) => askMove([open.id], to)}
          onPrev={openIdx > 0 ? () => openCandidate(visible[openIdx - 1].id, false) : null}
          onNext={openIdx >= 0 && openIdx < visible.length - 1 ? () => openCandidate(visible[openIdx + 1].id, false) : null}
          onUndo={() => undo(open.id)}
        />
      ) : null}

      {pending ? (
        <MoveDialog
          to={pending.to}
          names={pending.ids.map((id) => byId.get(id)?.summary.headline.name || "Candidate")}
          busy={busy}
          error={error}
          onCancel={() => { setPending(null); setError(null) }}
          onSubmit={submitMove}
        />
      ) : null}

      <div className="sr-only" aria-live="polite">{live}</div>
      {toast ? (
        <div className="pt-toast" role="status">
          {toast.text}
          {toast.undoId && undoLeft > 0 ? <button onClick={() => undo(toast.undoId!)}>Undo · {Math.floor(undoLeft / 60)}:{String(undoLeft % 60).padStart(2, "0")}</button> : null}
        </div>
      ) : null}
    </>
  )
}
