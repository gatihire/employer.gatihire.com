"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { BoardCandidate, BoardData } from "@/lib/data"
import { ALLOWED_MOVES, COLUMNS, MOVE_VERB, STAGE_LABEL, canMove, type Stage } from "@/lib/stages"
import { factValue, noticeDays } from "@/lib/summary"
import { prettyName, statusLine } from "@/lib/candidate-ui"
import { snapshot } from "@/lib/snapshot"
import { FactChips, Signals } from "./Snapshot"
import RoleStateControl from "./RoleStateControl"
import type { RoleState } from "@/lib/roleState"
import CompareModal from "./CompareModal"
import CandidateModal from "./CandidateModal"
import MoveDialog, { type MoveSubmit } from "./MoveDialog"
import { fmtIst } from "@/lib/interview"
import { useCardCache } from "./useCardCache"

type Pending = { ids: string[]; to: Stage }
type Sort = "best" | "newest" | "notice"
type Filter = "all" | "new" | "match" | "call" | "notice30"
type View = "list" | "board"
const TABS: { id: string; label: string; stages: Stage[] | null }[] = [
  ...COLUMNS.map((c) => ({ id: c.id, label: c.label, stages: c.stages })),
  { id: "all", label: "Everyone", stages: null },
]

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

const snapOf = (c: BoardCandidate) => snapshot({ ...c.summary, hr_note: c.hrNote })

const isNew = (c: BoardCandidate, lastSeenAt: string | null) => !c.viewedAt && (!lastSeenAt || c.sharedAt > lastSeenAt)

// ── list row ────────────────────────────────────────────────────────────────

function Row({ c, lastSeenAt, active, selected, onOpen, onToggle, onMove, onHover, inReview }: {
  c: BoardCandidate; lastSeenAt: string | null; active: boolean; selected: boolean; inReview: boolean
  onOpen: () => void; onToggle: () => void; onMove: (to: Stage) => void; onHover: () => void
}) {
  const s = c.summary
  const st = statusLine(c)
  const snap = snapOf(c)
  const moves = ALLOWED_MOVES[c.status] || []
  const canAct = c.status !== "withdrawn" && moves.length > 0
  const forward = moves.find((m) => m !== "rejected" && m !== "on_hold")
  const stop = (e: React.SyntheticEvent) => e.stopPropagation()
  return (
    <li
      className="pt-rrow"
      aria-current={active}
      tabIndex={0}
      onClick={onOpen}
      onMouseEnter={onHover}
      onFocus={onHover}
      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) onOpen() }}
    >
      {canAct ? <input type="checkbox" checked={selected} onClick={stop} onChange={onToggle} aria-label={`Select ${s.headline.name}`} /> : <span />}
      <div style={{ minWidth: 0 }}>
        <div className="pt-rname">{prettyName(s.headline.name)}{isNew(c, lastSeenAt) ? <span className="pt-new">New</span> : null}{c.updatedAt ? <span className="pt-new" style={{ background: "var(--gh-soft)", color: "var(--gh)" }}>Updated</span> : null}</div>
        <div className="pt-rhead">{snap.role || "Role not stated"}</div>
        <FactChips s={snap} />
      </div>
      <div className="pt-rwhy" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Signals s={snap} />
        {snap.why ? <span className="pt-why">{snap.why}</span> : null}
        {inReview && c.status === "pending" ? null : <span className={`pt-status ${st.tone}`}>{st.text}</span>}
      </div>
      <div className="pt-ractions" onClick={stop}>
        {c.status === "pending" ? (
          <>
            {forward ? <button className="pt-btn sm primary" onClick={() => onMove(forward)}>{MOVE_VERB[forward]}</button> : null}
            <button className="pt-btn sm" onClick={() => onMove("on_hold")}>Hold</button>
            <button className="pt-btn sm danger" onClick={() => onMove("rejected")}>Not a fit</button>
          </>
        ) : canAct && forward ? (
          <button className="pt-btn sm" onClick={() => onMove(forward)}>{MOVE_VERB[forward]}</button>
        ) : null}
      </div>
    </li>
  )
}

// ── board card ──────────────────────────────────────────────────────────────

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
  return (
    <div className="pt-menu" role="menu" ref={ref} onClick={(e) => e.stopPropagation()}>
      {(ALLOWED_MOVES[c.status] || []).map((m) => (
        <button key={m} role="menuitem" className={m === "rejected" ? "danger" : ""} onClick={() => { onClose(); onPick(m) }}>{MOVE_VERB[m]}</button>
      ))}
    </div>
  )
}

function Card({ c, lastSeenAt, active, menuOpen, onOpen, onMenu, onPick, onHover, dragProps }: {
  c: BoardCandidate; lastSeenAt: string | null; active: boolean; menuOpen: boolean
  onOpen: () => void; onMenu: (open: boolean) => void; onPick: (to: Stage) => void; onHover: () => void; dragProps: Record<string, unknown>
}) {
  const s = c.summary
  const st = statusLine(c)
  const snap = snapOf(c)
  const canAct = c.status !== "withdrawn" && (ALLOWED_MOVES[c.status] || []).length > 0
  return (
    <div role="button" tabIndex={0} className={`pt-kcard${c.status === "withdrawn" ? " muted" : ""}`} aria-current={active}
      onClick={onOpen} onMouseEnter={onHover} onFocus={onHover}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen() } }} {...dragProps}>
      <div className="pt-kname">
        <span>{prettyName(s.headline.name)}</span>
        {isNew(c, lastSeenAt) ? <span className="pt-new">New</span> : null}
        {canAct ? <button className="pt-kmore" aria-label={`Move ${s.headline.name}`} aria-haspopup="menu" aria-expanded={menuOpen} onClick={(e) => { e.stopPropagation(); onMenu(!menuOpen) }}>⋯</button> : null}
      </div>
      <div className="pt-kmeta">{snap.role || "Role not stated"}</div>
      <Signals s={snap} size="sm" showNoCall={false} />
      <FactChips s={snap} max={3} />
      <div className="pt-kfoot"><span className={`pt-status ${st.tone}`} style={{ whiteSpace: "normal" }}>{st.text}</span></div>
      {menuOpen ? <MoveMenu c={c} onPick={onPick} onClose={() => onMenu(false)} /> : null}
    </div>
  )
}

// ── page ────────────────────────────────────────────────────────────────────

export default function Board({ initial, initialOpen, viewer, roleState }: { initial: BoardData; initialOpen: string | null; viewer: { name: string; clientName: string }; roleState?: RoleState }) {
  const [data, setData] = useState(initial)
  const [view, setView] = useState<View>("list")
  const [tab, setTab] = useState(() => {
    // Opened from a link: start on the tab that holds that candidate, so "2 of 14" and Prev/Next work.
    const linked = initialOpen ? initial.candidates.find((c) => c.id === initialOpen) : null
    if (linked) return TABS.find((t) => t.stages?.includes(linked.status))?.id || "all"
    return initial.candidates.some((c) => c.status === "pending") ? "shortlisted" : "all"
  })
  const [openId, setOpenId] = useState<string | null>(initialOpen && initial.candidates.some((c) => c.id === initialOpen) ? initialOpen : null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ text: string; undoId?: string; until?: number } | null>(null)
  /** After an interview request: say plainly what happens next (not just a toast). */
  const [sent, setSent] = useState<{ names: string[]; times: string[]; gatiMeet: boolean } | null>(null)
  const [now, setNow] = useState(Date.now())
  const [q, setQ] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [sort, setSort] = useState<Sort>("best")
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropCol, setDropCol] = useState<string | null>(null)
  const [live, setLive] = useState("")
  const isPhone = useIsPhone()
  const cards = useCardCache()
  const [comparing, setComparing] = useState(false)
  const effView: View = isPhone ? "list" : view

  useEffect(() => {
    try {
      const v = localStorage.getItem("emp_view2"); if (v === "list" || v === "board") setView(v)
      const s = localStorage.getItem("emp_sort"); if (s === "best" || s === "newest" || s === "notice") setSort(s)
    } catch {}
  }, [])
  const persist = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch {} }

  // Deep link ?c=<id>; Back closes.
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

  useEffect(() => {
    if (!toast?.until) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [toast?.until])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.until ? 60_000 : 5000)
    return () => clearTimeout(t)
  }, [toast])

  const byId = useMemo(() => new Map(data.candidates.map((c) => [c.id, c])), [data.candidates])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let list = data.candidates.filter((c) => {
      const s = c.summary
      if (needle) {
        const hay = [s.headline.name, s.headline.current_role, s.headline.current_company, s.headline.location, ...(s.skills || [])].filter(Boolean).join(" ").toLowerCase()
        if (!hay.includes(needle)) return false
      }
      if (filter === "new" && !isNew(c, data.lastSeenAt)) return false
      if (filter === "match" && !(s.verdict === "strong_fit" || s.verdict === "good_fit")) return false
      if (filter === "call" && !s.call_available) return false
      if (filter === "notice30" && noticeDays(factValue(s, "Notice period")) > 30) return false
      return true
    })
    if (sort === "newest") list = [...list].sort((a, b) => b.sharedAt.localeCompare(a.sharedAt))
    else if (sort === "notice") list = [...list].sort((a, b) => noticeDays(factValue(a.summary, "Notice period")) - noticeDays(factValue(b.summary, "Notice period")))
    return list
  }, [data, q, filter, sort])

  const tabDef = TABS.find((t) => t.id === tab) || TABS[TABS.length - 1]
  const visible = effView === "list" && tabDef.stages ? filtered.filter((c) => tabDef.stages!.includes(c.status)) : filtered
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.id, t.stages ? filtered.filter((c) => t.stages!.includes(c.status)).length : filtered.length])), [filtered])

  const open = openId ? byId.get(openId) || null : null
  const openIdx = open ? visible.findIndex((c) => c.id === open.id) : -1

  useEffect(() => {
    if (!open) return
    void cards.load(open.id)
    if (!open.viewedAt) {
      void fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "card_viewed", shareCandidateId: open.id }) }).catch(() => {})
      setData((d) => ({ ...d, candidates: d.candidates.map((x) => (x.id === open.id ? { ...x, viewedAt: new Date().toISOString() } : x)) }))
    }
    const n = visible[openIdx + 1]; const p = visible[openIdx - 1]
    if (n) void cards.prefetch(n.id)
    if (p) void cards.prefetch(p.id)
  }, [open?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })

  const askMove = (ids: string[], to: Stage) => {
    const movable = ids.filter((id) => { const c = byId.get(id); return c && canMove(c.status, to) })
    if (!movable.length) { setToast({ text: "That step isn't available for this candidate." }); return }
    setPending({ ids: movable, to })
  }

  const submitMove = async (v: MoveSubmit) => {
    if (!pending) return
    const { ids, to } = pending
    const before = new Map(ids.map((id) => [id, byId.get(id)!]))
    const stamp = new Date().toISOString()
    setBusy(true)
    setData((d) => ({ ...d, candidates: d.candidates.map((c) => (before.has(c.id) ? { ...c, status: to, decidedAt: stamp, decidedBy: viewer.name, reason: v.reason, note: v.note || null, undoUntil: new Date(Date.now() + 600_000).toISOString() } : c)) }))
    setPending(null)
    setSelected(new Set())
    try {
      const single = ids.length === 1
      const res = single
        ? await fetch(`/api/candidates/${ids[0]}/move`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to, reason: v.reason, note: v.note || null, feedback: v.feedback || null, slots: v.slots, interview: v.interview, expected: before.get(ids[0])!.status }) })
        : await fetch(`/api/candidates/bulk`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, to, reason: v.reason, note: v.note || null }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.error || "Couldn't save that change.")
      const label = to === "rejected" ? "Marked not a fit" : to === "on_hold" ? "Put on hold" : to === "interview_r1" || to === "interview_r2" ? "Interview requested" : `Moved to ${STAGE_LABEL[to].toLowerCase()}`
      if (single) {
        const name = prettyName(before.get(ids[0])!.summary.headline.name).split(" ")[0]
        const extra = to === "interview_r1" || to === "interview_r2" ? " Your times were sent to the candidate." : " GatiHire has been told."
        setToast({ text: `${label}: ${name}.${extra}`, undoId: ids[0], until: Date.parse(j.undoUntil || "") || Date.now() + 600_000 })
        setLive(`${name}: ${label}`)
      } else {
        setToast({ text: `${label}: ${j.moved} candidate${j.moved === 1 ? "" : "s"}${j.failed ? ` · ${j.failed} couldn't be changed` : ""}.` })
        setLive(`${j.moved} candidates: ${label}`)
      }
      if (to === "interview_r1" || to === "interview_r2") {
        setSent({ names: ids.map((id) => prettyName(before.get(id)!.summary.headline.name)), times: (v.slots || []).map((s) => fmtIst(s.start)), gatiMeet: (v.interview?.mode || "video") === "video" && v.interview?.host !== "own" })
      }
      void refresh()
    } catch (e: any) {
      setData((d) => ({ ...d, candidates: d.candidates.map((c) => before.get(c.id) || c) }))
      setToast({ text: `${e?.message || "Couldn't save that change."} Nothing was changed.` })
      void refresh()
    } finally {
      setBusy(false)
    }
  }

  // Moving someone with a booked interview out of the interview stages cancels it — say so first.
  const cancelWarning = (p: Pending) => {
    if (p.to !== "rejected" && p.to !== "on_hold") return null
    const booked = p.ids.map((id) => byId.get(id)).filter((c) => c?.interview?.status === "confirmed" && c.interview.chosen_slot?.start && Date.parse(c.interview.chosen_slot.start) > Date.now())
    if (!booked.length) return null
    return booked.length === 1
      ? `This cancels the interview on ${fmtIst(booked[0]!.interview!.chosen_slot!.start)}. GatiHire will tell the candidate.`
      : `This cancels ${booked.length} booked interviews. GatiHire will tell the candidates.`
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
    else setToast({ text: `${c.summary.headline.name.split(" ")[0]} can't go from ${STAGE_LABEL[c.status].toLowerCase()} to ${col.label.toLowerCase()}.` })
  }

  const selectedList = [...selected].map((id) => byId.get(id)).filter(Boolean) as BoardCandidate[]
  /** "first interview on Sat, 5 Dec" when the (single) candidate's interview took place and has no outcome yet. */
  const pastInterviewLabel = (p: { ids: string[]; to: Stage }) => {
    if (p.ids.length !== 1) return null
    const c = byId.get(p.ids[0])
    const iv = c?.interview
    if (!c || (c.status !== "interview_r1" && c.status !== "interview_r2") || !iv || iv.status !== "confirmed" || !iv.chosen_slot?.start || iv.outcome) return null
    if (Date.parse(iv.chosen_slot.start) + 45 * 60_000 > Date.now()) return null
    return `${iv.round >= 2 ? "second" : "first"} interview on ${new Date(iv.chosen_slot.start).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}`
  }
  const bulkMoves = (["interview_r1", "on_hold", "rejected"] as Stage[]).filter((to) => selectedList.some((c) => canMove(c.status, to)))
  const pendingCount = data.candidates.filter((c) => c.status === "pending").length
  const newCount = data.candidates.filter((c) => isNew(c, data.lastSeenAt)).length
  const undoLeft = toast?.until ? Math.max(0, Math.round((toast.until - now) / 1000)) : 0
  const hover = (id: string) => () => void cards.prefetch(id)

  return (
    <>
      <div className="pt-rolebar">
        <div style={{ minWidth: 0, flex: "1 1 260px" }}>
          <nav className="pt-crumb" aria-label="Breadcrumb" style={{ marginBottom: 4 }}><Link href="/roles">Roles</Link><span aria-hidden>/</span><b>{data.title}</b></nav>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}><h1>{data.title}</h1>{roleState ? <RoleStateControl jobId={data.jobId} initial={roleState} /> : null}</div>
          <p className="pt-sub">
            {[data.location, `${data.candidates.length} shared`, pendingCount ? `${pendingCount} to review` : "all reviewed", newCount ? `${newCount} new` : null].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="pt-tools">
          <input className="pt-search" type="search" placeholder="Search name, company or skill" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search candidates" />
          <select className="pt-select" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="Show">
            <option value="all">Show: everyone</option>
            <option value="new">New since last visit</option>
            <option value="match">Strong or good match</option>
            <option value="call">Has a screening call</option>
            <option value="notice30">Notice 30 days or less</option>
          </select>
          <select className="pt-select" value={sort} onChange={(e) => { setSort(e.target.value as Sort); persist("emp_sort", e.target.value) }} aria-label="Sort">
            <option value="best">Best match first</option>
            <option value="newest">Newest first</option>
            <option value="notice">Shortest notice first</option>
          </select>
          {!isPhone ? (
            <div className="pt-seg" role="group" aria-label="View">
              <button aria-pressed={view === "list"} onClick={() => { setView("list"); persist("emp_view2", "list") }}>List</button>
              <button aria-pressed={view === "board"} onClick={() => { setView("board"); persist("emp_view2", "board") }}>Board</button>
            </div>
          ) : null}
        </div>
      </div>

      {data.candidates.length === 0 ? (
        <main className="pt-scroll"><div className="pt-wrap"><div className="pt-empty">No candidates are shared for this role yet. You&apos;ll get an email when GatiHire shares some.</div></div></main>
      ) : effView === "list" ? (
        <>
          <nav className="pt-tabsbar" role="tablist" aria-label="Stages">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}<b>{counts[t.id]}</b></button>
            ))}
          </nav>
          <main className="pt-rlist" aria-label={tabDef.label}>
            {tabDef.stages ? <p className="pt-small" style={{ margin: "0 0 10px" }}>{COLUMNS.find((c) => c.id === tab)?.help}</p> : null}
            {visible.length ? (
              <ul className="pt-list">
                {visible.map((c) => (
                  <Row key={c.id} c={c} lastSeenAt={data.lastSeenAt} active={openId === c.id} selected={selected.has(c.id)}
                    onOpen={() => openCandidate(c.id)} onToggle={() => toggle(c.id)} onMove={(to) => askMove([c.id], to)} onHover={hover(c.id)} inReview={tab === "shortlisted"} />
                ))}
              </ul>
            ) : (
              <div className="pt-empty">
                {q || filter !== "all" ? "No candidates match. Clear the search or filter." : tab === "shortlisted" ? "You've reviewed everyone here." : `Nobody in ${tabDef.label.toLowerCase()} yet.`}
              </div>
            )}
          </main>
        </>
      ) : (
        <main className="pt-kanban" aria-label="Candidates by stage">
          {COLUMNS.map((col) => {
            const items = filtered.filter((c) => col.stages.includes(c.status))
            return (
              <section key={col.id} className={`pt-col${dropCol === col.id ? " drop" : ""}`} aria-label={col.label}
                onDragOver={(e) => { if (dragId) { e.preventDefault(); setDropCol(col.id) } }}
                onDragLeave={() => setDropCol((d) => (d === col.id ? null : d))}
                onDrop={(e) => { e.preventDefault(); onDrop(col.id) }}>
                <div className="pt-col-head"><div><span>{col.label}</span><b>{items.length}</b></div><p>{col.help}</p></div>
                <div className="pt-col-body">
                  {items.length === 0 ? <p className="pt-small" style={{ padding: "4px 4px 8px" }}>{q || filter !== "all" ? "No matches." : "Nobody here yet."}</p> : null}
                  {items.map((c) => (
                    <Card key={c.id} c={c} lastSeenAt={data.lastSeenAt} active={openId === c.id} menuOpen={menuFor === c.id}
                      onOpen={() => openCandidate(c.id)} onMenu={(o) => setMenuFor(o ? c.id : null)} onPick={(to) => askMove([c.id], to)} onHover={hover(c.id)}
                      dragProps={c.status !== "withdrawn" ? { draggable: true, onDragStart: () => setDragId(c.id), onDragEnd: () => { setDragId(null); setDropCol(null) } } : {}} />
                  ))}
                </div>
              </section>
            )
          })}
        </main>
      )}

      {selectedList.length ? (
        <div className="pt-bulk" role="toolbar" aria-label="Selected candidates">
          <span style={{ fontWeight: 600, fontSize: 13.5 }}>{selectedList.length} selected</span>
          {bulkMoves.map((to) => <button key={to} className={`pt-btn ${to === "interview_r1" ? "primary" : ""}`} onClick={() => askMove([...selected], to)}>{MOVE_VERB[to]}</button>)}
          {selectedList.length >= 2 && selectedList.length <= 3 ? <button className="pt-btn" onClick={() => setComparing(true)}>Compare</button> : selectedList.length === 1 ? <span className="pt-small hide-sm" style={{ color: "rgba(255,255,255,.75)" }}>Select 2–3 to compare</span> : null}
          <button className="pt-btn" onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      ) : null}

      {comparing && selectedList.length >= 2 ? (
        <CompareModal
          list={selectedList.slice(0, 3)}
          cards={{ get: (id) => cards.get(id) }}
          load={cards.load}
          onClose={() => setComparing(false)}
          onOpen={(id) => { setComparing(false); openCandidate(id) }}
          onMove={(id, to) => { setComparing(false); askMove([id], to) }}
        />
      ) : null}

      {open ? (
        <CandidateModal
          c={open}
          card={cards.get(open.id)}
          position={openIdx >= 0 ? `${openIdx + 1} of ${visible.length}` : ""}
          onClose={() => openCandidate(null)}
          onMove={(to) => askMove([open.id], to)}
          onPrev={openIdx > 0 ? () => openCandidate(visible[openIdx - 1].id, false) : null}
          onNext={openIdx >= 0 && openIdx < visible.length - 1 ? () => openCandidate(visible[openIdx + 1].id, false) : null}
          onUndo={() => undo(open.id)}
          onChanged={() => void refresh()}
        />
      ) : null}

      {pending ? (
        <MoveDialog to={pending.to} names={pending.ids.map((id) => prettyName(byId.get(id)?.summary.headline.name || "Candidate"))} busy={busy} error={null} warning={cancelWarning(pending)} onCancel={() => setPending(null)} onSubmit={submitMove} afterInterview={pastInterviewLabel(pending)} />
      ) : null}

      {sent ? (
        <div className="pt-scrim top" onClick={(e) => e.target === e.currentTarget && setSent(null)}>
          <div className="pt-sheet" role="dialog" aria-modal="true" aria-label="Interview request sent">
            <div>
              <h2 className="pt-h2">Request sent ✓</h2>
              <p style={{ marginTop: 8 }}>
                {sent.times.length
                  ? <>We&apos;ve emailed {sent.names.length === 1 ? sent.names[0].split(" ")[0] : "each candidate"} your times ({sent.times.join(" · ")} IST). As soon as {sent.names.length === 1 ? "they pick" : "each picks"} one, you&apos;ll both get a calendar invite{sent.gatiMeet ? " with the Google Meet link" : ""}.</>
                  : <>We&apos;ve asked {sent.names.length === 1 ? sent.names[0].split(" ")[0] : "each candidate"} when they&apos;re free. You&apos;ll get their times by email and here, to pick one.</>}
              </p>
              <p className="pt-small" style={{ marginTop: 8 }}>Usually within a few hours. If they don&apos;t reply, GatiHire follows up.</p>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}><button className="pt-btn primary" onClick={() => setSent(null)}>Got it</button></div>
          </div>
        </div>
      ) : null}

      <div className="sr-only" aria-live="polite">{live}</div>
      {toast ? (
        <div className="pt-toast" role="status">
          <span>{toast.text}</span>
          {toast.undoId && undoLeft > 0 ? <button onClick={() => undo(toast.undoId!)}>Undo · {Math.floor(undoLeft / 60)}:{String(undoLeft % 60).padStart(2, "0")}</button> : null}
        </div>
      ) : null}
    </>
  )
}
