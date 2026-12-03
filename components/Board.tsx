"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import type { BoardCandidate } from "@/lib/data"
import { ALLOWED_MOVES, COLUMNS, STAGE_LABEL, canMove, type Stage } from "@/lib/stages"
import TopBar from "./TopBar"
import ProfilePanel, { STATUS_TONE } from "./ProfilePanel"
import MoveDialog from "./MoveDialog"

type BoardData = { jobId: string; title: string; location: string | null; candidates: BoardCandidate[] }
type Pending = { ids: string[]; to: Stage }

const VERDICT_SHORT: Record<string, { label: string; tone: string }> = {
  strong_fit: { label: "Strong", tone: "ok" },
  good_fit: { label: "Good", tone: "ok" },
  possible_fit: { label: "Possible", tone: "warn" },
  not_fit: { label: "Weak", tone: "bad" },
}

function fact(c: BoardCandidate, label: string) {
  return c.card.facts.find((f) => f.label === label)?.value || null
}

function CardTags({ c }: { c: BoardCandidate }) {
  const v = c.card.call.verdict ? VERDICT_SHORT[c.card.call.verdict] : null
  return (
    <div className="pt-ktags">
      {c.status === "pending" && !c.viewedAt ? <span className="pt-tag">New</span> : null}
      {c.updatedAt ? <span className="pt-tag info">Updated</span> : null}
      {c.status === "on_hold" ? <span className="pt-tag plain">On hold</span> : null}
      {c.status === "withdrawn" ? <span className="pt-tag plain">No longer available</span> : null}
      {v ? <span className={`pt-pill ${v.tone}`} style={{ height: 19, fontSize: 10.5 }}>{v.label}</span> : null}
    </div>
  )
}

export default function Board({ initial, viewer }: { initial: BoardData; viewer: { name: string; clientName: string } }) {
  const [data, setData] = useState(initial)
  const [view, setView] = useState<"kanban" | "table">("kanban")
  const [openId, setOpenId] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<{ text: string; undoId?: string } | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropCol, setDropCol] = useState<string | null>(null)

  useEffect(() => {
    try {
      const v = localStorage.getItem("emp_view")
      if (v === "table" || v === "kanban") setView(v)
    } catch {}
  }, [])
  const switchView = (v: "kanban" | "table") => {
    setView(v)
    try { localStorage.setItem("emp_view", v) } catch {}
  }

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/roles/${data.jobId}`, { cache: "no-store" })
      if (res.status === 401) { window.location.href = "/login"; return }
      const j = await res.json()
      if (res.ok && j.board) setData(j.board)
    } catch {}
  }, [data.jobId])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.undoId ? 12000 : 4000)
    return () => clearTimeout(t)
  }, [toast])

  const byId = useMemo(() => new Map(data.candidates.map((c) => [c.id, c])), [data.candidates])
  const open = openId ? byId.get(openId) || null : null

  const openCard = (c: BoardCandidate) => {
    setOpenId(c.id)
    if (!c.viewedAt) {
      void fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "card_viewed", shareCandidateId: c.id }) }).catch(() => {})
      setData((d) => ({ ...d, candidates: d.candidates.map((x) => (x.id === c.id ? { ...x, viewedAt: new Date().toISOString() } : x)) }))
    }
  }

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  // Moves needing nothing extra (hold) could go straight through, but every
  // move gets the dialog: it carries the note, and the undo line.
  const askMove = (ids: string[], to: Stage) => {
    const movable = ids.filter((id) => { const c = byId.get(id); return c && canMove(c.status, to) })
    if (!movable.length) { setToast({ text: `That move isn't available for ${ids.length > 1 ? "these candidates" : "this candidate"}.` }); return }
    setError(null)
    setPending({ ids: movable, to })
  }

  const submitMove = async (v: { reason: string | null; note: string; slots: { start: string }[] }) => {
    if (!pending) return
    setBusy(true)
    setError(null)
    try {
      const single = pending.ids.length === 1
      const res = single
        ? await fetch(`/api/candidates/${pending.ids[0]}/move`, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ to: pending.to, reason: v.reason, note: v.note || null, slots: v.slots, expected: byId.get(pending.ids[0])?.status }),
          })
        : await fetch(`/api/candidates/bulk`, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: pending.ids, to: pending.to, reason: v.reason, note: v.note || null }),
          })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) { setError(j.error || "Couldn't save that change. Try again."); if (res.status === 409) void refresh(); return }
      const label = pending.to === "rejected" ? "Rejected" : pending.to === "on_hold" ? "On hold" : `Moved to ${STAGE_LABEL[pending.to]}`
      if (single) {
        const name = byId.get(pending.ids[0])?.card.headline.name.split(" ")[0] || "Candidate"
        setToast({ text: `${label}: ${name}. GatiHire has been told.`, undoId: pending.ids[0] })
      } else {
        setToast({ text: `${label}: ${j.moved} candidate${j.moved === 1 ? "" : "s"}${j.failed ? ` · ${j.failed} couldn't be moved` : ""}.` })
      }
      setPending(null)
      setSelected(new Set())
      await refresh()
    } catch {
      setError("You seem to be offline. Nothing was saved — try again.")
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
    if (!c || !col) return
    const to = col.stages.find((s) => s !== "withdrawn" && canMove(c.status, s))
    if (to) askMove([c.id], to)
    else if (!col.stages.includes(c.status)) setToast({ text: `${c.card.headline.name.split(" ")[0]} can't move from ${STAGE_LABEL[c.status]} to ${col.label}.` })
  }

  const selectedList = [...selected].map((id) => byId.get(id)).filter(Boolean) as BoardCandidate[]
  const bulkMoves = useMemo(() => {
    if (!selectedList.length) return [] as Stage[]
    const all: Stage[] = ["interview_r1", "interview_r2", "offer", "on_hold", "rejected"]
    return all.filter((to) => selectedList.some((c) => canMove(c.status, to)))
  }, [selectedList])

  const pendingCount = data.candidates.filter((c) => c.status === "pending").length

  return (
    <>
      <TopBar clientName={viewer.clientName} viewerName={viewer.name} crumb={<><Link href="/">Roles</Link><span aria-hidden>/</span><b>{data.title}</b></>} />
      <div className="pt-rolebar">
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 17, letterSpacing: "-0.01em" }}>{data.title}</div>
          <div className="pt-sub" style={{ fontSize: 12.5 }}>{[data.location, `${data.candidates.length} shared`, pendingCount ? `${pendingCount} to review` : null].filter(Boolean).join(" · ")}</div>
        </div>
        <div className="pt-seg" role="group" aria-label="View" style={{ marginLeft: "auto" }}>
          <button aria-pressed={view === "kanban"} onClick={() => switchView("kanban")}>Board</button>
          <button aria-pressed={view === "table"} onClick={() => switchView("table")}>Table</button>
        </div>
      </div>

      {data.candidates.length === 0 ? (
        <main className="pt-scroll"><div className="pt-wrap"><div className="pt-empty">No candidates are shared for this role yet.</div></div></main>
      ) : view === "kanban" ? (
        <main className="pt-kanban" aria-label="Candidates by stage">
          {COLUMNS.map((col) => {
            const items = data.candidates.filter((c) => col.stages.includes(c.status))
            return (
              <section
                key={col.id}
                className={`pt-col${dropCol === col.id ? " drop" : ""}`}
                aria-label={col.label}
                onDragOver={(e) => { if (dragId) { e.preventDefault(); setDropCol(col.id) } }}
                onDragLeave={() => setDropCol((d) => (d === col.id ? null : d))}
                onDrop={(e) => { e.preventDefault(); onDrop(col.id) }}
              >
                <div className="pt-col-head"><span>{col.label}</span><b>{items.length}</b></div>
                <div className="pt-col-body">
                  {items.length === 0 ? <div className="pt-sub" style={{ fontSize: 12, padding: "4px 4px 8px" }}>{col.id === "shortlisted" ? "Everyone here has been reviewed." : "Drag a card here, or use the profile."}</div> : null}
                  {items.map((c) => {
                    const notice = fact(c, "Notice period")
                    const ctc = fact(c, "Expected CTC")
                    return (
                      <div
                        key={c.id}
                        role="button"
                        tabIndex={0}
                        className={`pt-kcard${c.status === "withdrawn" ? " muted" : ""}`}
                        aria-current={openId === c.id}
                        draggable={c.status !== "withdrawn" && (ALLOWED_MOVES[c.status] || []).length > 0}
                        onDragStart={() => setDragId(c.id)}
                        onDragEnd={() => { setDragId(null); setDropCol(null) }}
                        onClick={() => openCard(c)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCard(c) } }}
                      >
                        {c.status !== "withdrawn" ? (
                          <input type="checkbox" checked={selected.has(c.id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(c.id)} aria-label={`Select ${c.card.headline.name}`} />
                        ) : null}
                        <div className="pt-kname"><span>{c.card.headline.name}</span></div>
                        <div className="pt-kmeta">{[c.card.headline.current_role, c.card.headline.current_company].filter(Boolean).join(" · ") || "—"}</div>
                        <div className="pt-kmeta mono">{[c.card.headline.experience_years != null ? `${c.card.headline.experience_years} yrs` : null, notice ? `${notice} notice` : null, ctc ? `exp. ${ctc}` : null].filter(Boolean).join(" · ")}</div>
                        <CardTags c={c} />
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </main>
      ) : (
        <main className="pt-tablewrap">
          <table className="pt-table">
            <thead>
              <tr><th style={{ width: 34 }} aria-label="Select" /><th>Candidate</th><th>Stage</th><th>AI call</th><th>CV match</th><th>Experience</th><th>Notice</th><th>Expected CTC</th><th>Shared</th></tr>
            </thead>
            <tbody>
              {data.candidates.map((c) => {
                const v = c.card.call.verdict ? VERDICT_SHORT[c.card.call.verdict] : null
                return (
                  <tr key={c.id} onClick={() => openCard(c)}>
                    <td onClick={(e) => e.stopPropagation()}>{c.status !== "withdrawn" ? <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} aria-label={`Select ${c.card.headline.name}`} /> : null}</td>
                    <td><div style={{ fontWeight: 700 }}>{c.card.headline.name}</div><div className="pt-sub" style={{ fontSize: 12 }}>{[c.card.headline.current_role, c.card.headline.current_company].filter(Boolean).join(" · ")}</div></td>
                    <td><span className={`pt-pill ${STATUS_TONE[c.status]}`}>{STAGE_LABEL[c.status]}</span></td>
                    <td>{v ? <span className={`pt-pill ${v.tone}`}>{v.label}</span> : <span className="pt-sub">—</span>}</td>
                    <td className="mono">{c.card.resume_fit.score ?? "—"}</td>
                    <td className="mono">{c.card.headline.experience_years != null ? `${c.card.headline.experience_years} yrs` : "—"}</td>
                    <td>{fact(c, "Notice period") || "—"}</td>
                    <td className="mono">{fact(c, "Expected CTC") || "—"}</td>
                    <td className="pt-sub" style={{ fontSize: 12 }}>{new Date(c.sharedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </main>
      )}

      {selectedList.length ? (
        <div className="pt-bulk" role="toolbar" aria-label="Selected candidates">
          <span style={{ fontWeight: 700, fontSize: 13 }}>{selectedList.length} selected</span>
          {bulkMoves.map((to) => (
            <button key={to} className={`pt-btn ${to === "rejected" ? "" : "ok"}`} onClick={() => askMove([...selected], to)}>
              {to === "rejected" ? "Reject" : to === "on_hold" ? "Hold" : to === "interview_r1" ? "Move to interview" : STAGE_LABEL[to]}
            </button>
          ))}
          <button className="pt-btn ghost" style={{ color: "inherit" }} onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      ) : null}

      {open ? <ProfilePanel c={open} onClose={() => setOpenId(null)} onMove={(to) => askMove([open.id], to)} /> : null}

      {pending ? (
        <MoveDialog
          to={pending.to}
          names={pending.ids.map((id) => byId.get(id)?.card.headline.name || "Candidate")}
          busy={busy}
          error={error}
          onCancel={() => { setPending(null); setError(null) }}
          onSubmit={submitMove}
        />
      ) : null}

      {toast ? (
        <div className="pt-toast" role="status">
          {toast.text}
          {toast.undoId ? <button onClick={() => undo(toast.undoId!)}>Undo</button> : null}
        </div>
      ) : null}
    </>
  )
}
