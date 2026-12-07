"use client"

import { tidyPlace, yearsLabel } from "@/lib/tidy"
import { useEffect } from "react"
import type { BoardCandidate } from "@/lib/data"
import type { ClientCard } from "@/lib/card/client-card"
import { ALLOWED_MOVES, MOVE_VERB, type Stage } from "@/lib/stages"
import { prettyName, statusLine } from "@/lib/candidate-ui"
import { ctc, notice, snapshot } from "@/lib/snapshot"
import { Signals } from "./Snapshot"

const fact = (c: BoardCandidate, label: string) => c.summary.facts.find((f) => f.label === label)?.value || null

/** 2–3 candidates side by side: the same data points as the list, plus summary and CV strengths. */
export default function CompareModal({ list, cards, load, onClose, onOpen, onMove }: {
  list: BoardCandidate[]
  cards: { get: (id: string) => ClientCard | null }
  load: (id: string) => Promise<unknown>
  onClose: () => void
  onOpen: (id: string) => void
  onMove: (id: string, to: Stage) => void
}) {
  useEffect(() => { list.forEach((c) => void load(c.id)) }, [list, load])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", esc)
    return () => window.removeEventListener("keydown", esc)
  }, [onClose])

  const rows: { label: string; value: (c: BoardCandidate) => string | null }[] = [
    { label: "Experience", value: (c) => yearsLabel(c.summary.headline.experience_years) },
    { label: "Notice", value: (c) => notice(fact(c, "Notice period"))?.value || null },
    { label: "Expected CTC", value: (c) => ctc(fact(c, "Expected CTC")) },
    { label: "Current CTC", value: (c) => ctc(fact(c, "Current CTC")) },
    { label: "Location", value: (c) => tidyPlace(c.summary.headline.location) },
    { label: "Relocate", value: (c) => fact(c, "Willing to relocate") },
  ]

  return (
    <div className="pt-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pt-compare" role="dialog" aria-modal="true" aria-label="Compare candidates">
        <div className="pt-modal-head">
          <b style={{ fontSize: 15 }}>Compare {list.length} candidates</b>
          <span style={{ marginLeft: "auto" }} />
          <button className="pt-btn sm" onClick={onClose}>Close</button>
        </div>
        <div className="pt-compare-body">
          <table className="pt-ctable">
            <thead>
              <tr>
                <th aria-label="Field" />
                {list.map((c) => {
                  const s = snapshot({ ...c.summary, hr_note: c.hrNote })
                  const st = statusLine(c)
                  return (
                    <th key={c.id}>
                      <button className="pt-link" style={{ fontSize: 16, fontWeight: 600, color: "var(--ink)" }} onClick={() => onOpen(c.id)}>{prettyName(c.summary.headline.name)}</button>
                      <div className="pt-small" style={{ fontWeight: 400, margin: "2px 0 8px" }}>{s.role || "Role not stated"}</div>
                      <Signals s={s} size="sm" />
                      <div style={{ marginTop: 8 }}><span className={`pt-status ${st.tone}`} style={{ whiteSpace: "normal" }}>{st.text}</span></div>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.filter((r) => list.some((c) => r.value(c))).map((r) => (
                <tr key={r.label}>
                  <td className="k">{r.label}</td>
                  {list.map((c) => <td key={c.id}>{r.value(c) || <span className="pt-small">Not shared</span>}</td>)}
                </tr>
              ))}
              <tr>
                <td className="k">Why consider</td>
                {list.map((c) => {
                  const card = cards.get(c.id)
                  const pts = card?.brief?.highlights?.length ? card.brief.highlights : card?.resume_fit?.pros?.slice(0, 3) || []
                  return <td key={c.id}>{card ? (pts.length ? <ul className="pt-brief-l ok">{pts.map((x, i) => <li key={i}>{x}</li>)}</ul> : <span className="pt-small">No summary yet</span>) : <div className="pt-skel" style={{ height: 60 }} />}</td>
                })}
              </tr>
              <tr>
                <td className="k">Ask in the interview</td>
                {list.map((c) => {
                  const card = cards.get(c.id)
                  const pts = card?.brief?.watch || []
                  return <td key={c.id}>{card ? (pts.length ? <ul className="pt-brief-l check">{pts.map((x, i) => <li key={i}>{x}</li>)}</ul> : <span className="pt-small">Nothing specific</span>) : <div className="pt-skel" style={{ height: 40 }} />}</td>
                })}
              </tr>
              <tr>
                <td className="k">Skills</td>
                {list.map((c) => <td key={c.id}><div className="pt-skillchips">{(c.summary.skills || []).slice(0, 8).map((x) => <span key={x}>{x}</span>)}</div></td>)}
              </tr>
              <tr>
                <td className="k" />
                {list.map((c) => {
                  const moves = c.status === "withdrawn" ? [] : ALLOWED_MOVES[c.status] || []
                  const fwd = moves.find((m) => m !== "rejected" && m !== "on_hold")
                  return (
                    <td key={c.id}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {fwd ? <button className="pt-btn sm primary" onClick={() => onMove(c.id, fwd)}>{MOVE_VERB[fwd]}</button> : null}
                        {moves.includes("on_hold") ? <button className="pt-btn sm" onClick={() => onMove(c.id, "on_hold")}>Hold</button> : null}
                        {moves.includes("rejected") ? <button className="pt-btn sm danger" onClick={() => onMove(c.id, "rejected")}>Not a fit</button> : null}
                        <button className="pt-btn sm ghost" onClick={() => onOpen(c.id)}>Open profile</button>
                      </div>
                    </td>
                  )
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
