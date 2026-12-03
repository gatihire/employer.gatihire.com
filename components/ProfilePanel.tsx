"use client"

import { useEffect, useRef, useState } from "react"
import type { BoardCandidate } from "@/lib/data"
import type { ClientCardEvidence } from "@/lib/card/client-card"
import { ALLOWED_MOVES, REJECT_REASONS, STAGE_LABEL, type Stage } from "@/lib/stages"

const VERDICT: Record<string, { label: string; tone: string }> = {
  strong_fit: { label: "Strongly recommended", tone: "ok" },
  good_fit: { label: "Recommended", tone: "ok" },
  possible_fit: { label: "Worth a conversation", tone: "warn" },
  not_fit: { label: "Weak match", tone: "bad" },
}
const EVIDENCE: Record<string, { label: string; tone: string }> = {
  verified: { label: "Confirmed", tone: "ok" },
  partial: { label: "Partly shown", tone: "warn" },
  contradicted: { label: "Contradicted", tone: "bad" },
  not_answered: { label: "No clear answer", tone: "plain" },
  declined: { label: "Declined", tone: "plain" },
  not_asked: { label: "Not covered", tone: "plain" },
}
export const STATUS_TONE: Record<Stage, string> = {
  pending: "brand", on_hold: "warn", interview_r1: "info", interview_r2: "info", offer: "ok", rejected: "plain", withdrawn: "plain",
}
const SOURCE: Record<string, string> = { application: "from application", whatsapp: "on WhatsApp", call: "on the call", resume: "from CV" }

function mmss(sec: number | null) {
  return sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}` : null
}
function fmt(iso: string | null) {
  return iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : ""
}
function digits(s: string) {
  return s.replace(/[^\d+]/g, "")
}

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return <>{text}</>
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>
}

type Tab = "why" | "call" | "resume" | "profile"

export default function ProfilePanel({
  c,
  onClose,
  onMove,
}: {
  c: BoardCandidate
  onClose: () => void
  onMove: (to: Stage) => void
}) {
  const card = c.card
  const [tab, setTab] = useState<Tab>("why")
  const [q, setQ] = useState("")
  const [hit, setHit] = useState<number | null>(null)
  const lineRefs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => { setTab("why"); setQ(""); setHit(null) }, [c.id])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  const showQuote = (quote: string) => {
    setTab("call")
    const needle = quote.toLowerCase().slice(0, 40)
    const idx = card.call.transcript.findIndex((l) => l.text.toLowerCase().includes(needle))
    if (idx < 0) return
    setHit(idx)
    setTimeout(() => lineRefs.current[idx]?.scrollIntoView({ behavior: "smooth", block: "center" }), 60)
  }
  const openTranscript = () => {
    setTab("call")
    void fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "transcript_opened", shareCandidateId: c.id }) }).catch(() => {})
  }

  const verdict = card.call.verdict ? VERDICT[card.call.verdict] : null
  const asked = card.call.evidence.filter((e: ClientCardEvidence) => e.status !== "not_asked")
  const facts = card.facts
  const moves = ALLOWED_MOVES[c.status] || []
  const forward = moves.filter((m) => m !== "rejected" && m !== "on_hold")
  const phone = card.contact.phone ? digits(card.contact.phone) : null
  const reasonLabel = c.reason ? REJECT_REASONS.find((r) => r.id === c.reason)?.label : null

  return (
    <>
      <div className="pt-drawer-scrim" onClick={onClose} />
      <aside className="pt-drawer" role="dialog" aria-modal="true" aria-label={`${card.headline.name} profile`}>
        <div className="pt-drawer-head">
          <button className="pt-btn sm ghost" onClick={onClose} aria-label="Close profile">← Back</button>
          <span className={`pt-pill ${STATUS_TONE[c.status]}`}>{STAGE_LABEL[c.status]}</span>
          {c.updatedAt ? <span className="pt-tag info">Updated</span> : null}
          <span style={{ marginLeft: "auto" }} />
          {phone ? <a className="pt-btn sm" href={`tel:${phone}`}>Call</a> : null}
          {phone ? <a className="pt-btn sm" href={`https://wa.me/${phone.replace(/^\+/, "")}`} target="_blank" rel="noopener noreferrer">WhatsApp</a> : null}
          {card.contact.email ? <a className="pt-btn sm" href={`mailto:${card.contact.email}`}>Email</a> : null}
        </div>

        <div className="pt-drawer-body">
          <div className="pt-dossier-in" style={{ maxWidth: "none" }}>
            <header style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <h2 className="pt-dname">{card.headline.name}</h2>
              <div className="pt-sub" style={{ fontSize: 14 }}>
                {[card.headline.current_role, card.headline.current_company && `at ${card.headline.current_company}`].filter(Boolean).join(" ")}
                {[card.headline.experience_years != null ? `${card.headline.experience_years} yrs` : null, card.headline.location].filter(Boolean).map((s) => ` · ${s}`).join("")}
              </div>
              {c.status === "withdrawn" ? <p className="pt-sub">GatiHire has withdrawn this candidate — they're no longer available.</p> : null}
              {c.decidedAt && c.status !== "pending" ? (
                <p className="pt-sub" style={{ fontSize: 12.5 }}>
                  {STAGE_LABEL[c.status]} · {c.decidedBy || "your team"} · {fmt(c.decidedAt)}{reasonLabel ? ` · ${reasonLabel}` : ""}{c.note ? ` — “${c.note}”` : ""}
                </p>
              ) : null}
              {c.slots.length && (c.status === "interview_r1" || c.status === "interview_r2") ? (
                <p className="pt-sub" style={{ fontSize: 12.5 }}>Your preferred times: {c.slots.map((s) => fmt(s.start)).join(" · ")} (IST)</p>
              ) : null}
            </header>

            <div className="pt-dtabs" role="tablist">
              {([["why", "Why this candidate"], ["call", "AI screening"], ["resume", "Resume"], ["profile", "Profile"]] as [Tab, string][]).map(([id, label]) => (
                <button key={id} role="tab" className="pt-dtab" aria-selected={tab === id} onClick={() => (id === "call" ? openTranscript() : setTab(id))}>{label}</button>
              ))}
            </div>

            {tab === "why" ? (
              <>
                {card.hr_note ? (
                  <section className="pt-section">
                    <h3 className="pt-label">Why we picked {card.headline.name.split(" ")[0]}</h3>
                    <div className="pt-note"><div style={{ fontWeight: 650 }}>“{card.hr_note}”</div><div className="pt-sub" style={{ fontSize: 12 }}>— your GatiHire recruiter</div></div>
                  </section>
                ) : null}

                <section className="pt-section">
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                    <h3 className="pt-label">CV matches the job</h3>
                    {card.resume_fit.score != null ? <span className="mono" style={{ fontWeight: 700 }}>{card.resume_fit.score}/100</span> : null}
                  </div>
                  <div className="pt-card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {card.resume_fit.pros.length ? <div><strong>Has:</strong> {card.resume_fit.pros.join("; ")}</div> : null}
                    {card.resume_fit.gaps.length ? <div><strong>Missing:</strong> {card.resume_fit.gaps.join("; ")}</div> : null}
                    {!card.resume_fit.pros.length && !card.resume_fit.gaps.length ? <span className="pt-sub">{card.resume_fit.summary || "No CV analysis yet."}</span> : null}
                  </div>
                </section>

                {facts.length ? (
                  <section className="pt-section">
                    <h3 className="pt-label">What they told us</h3>
                    <div className="pt-facts">
                      {facts.map((f) => (
                        <div className="pt-fact" key={f.label}>
                          <div className="pt-label" style={{ fontSize: 10 }}>{f.label}</div>
                          <div className="pt-fact-v">{f.value}</div>
                          {f.source ? <div className="pt-fact-s">{SOURCE[f.source] || ""}</div> : null}
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null}

                <section className="pt-section">
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <h3 className="pt-label">AI screening call{card.call.duration_sec ? ` · ${mmss(card.call.duration_sec)}` : ""}</h3>
                    {verdict ? <span className={`pt-pill ${verdict.tone}`}>{verdict.label}</span> : null}
                  </div>
                  {card.call.available ? (
                    <div className="pt-card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {card.call.summary ? <p>{card.call.summary}</p> : null}
                      {card.call.strengths.length ? <div><strong>Strengths:</strong> {card.call.strengths.join("; ")}</div> : null}
                      {card.call.not_confirmed.length || card.call.concerns.length ? (
                        <div><strong>To explore in your interview:</strong> {[...card.call.not_confirmed, ...card.call.concerns].slice(0, 4).join("; ")}</div>
                      ) : null}
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                        {card.call.recording_available ? <button className="pt-btn sm" onClick={openTranscript}>▶ Listen</button> : null}
                        {card.call.transcript.length ? <button className="pt-btn sm" onClick={openTranscript}>Read transcript</button> : null}
                        {asked.length ? <button className="pt-btn sm" onClick={() => setTab("call")}>Questions asked</button> : null}
                      </div>
                    </div>
                  ) : (
                    <div className="pt-card pt-sub">This candidate wasn't screened by an AI call. The CV match and our recruiter's note explain why we shared them.</div>
                  )}
                </section>
              </>
            ) : null}

            {tab === "call" ? (
              card.call.available ? (
                <>
                  {card.call.recording_available ? (
                    <audio key={c.id} controls preload="none" src={`/api/candidates/${c.id}/media?kind=recording&redirect=1`} style={{ width: "100%" }}>
                      Your browser can't play this recording.
                    </audio>
                  ) : <p className="pt-sub">The recording isn't available for this call.</p>}

                  {asked.length ? (
                    <section className="pt-section">
                      <h3 className="pt-label">Questions asked · what the call confirmed</h3>
                      <div className="pt-ev">
                        {asked.map((e, i) => {
                          const s = EVIDENCE[e.status] || EVIDENCE.not_answered
                          return (
                            <div className="pt-ev-row" key={i}>
                              <div style={{ fontWeight: 650 }}>{e.label}</div>
                              <div><span className={`pt-pill ${s.tone}`}>{s.label}</span></div>
                              <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                                {e.quote ? <button className="q" onClick={() => showQuote(e.quote!)} title="Show in transcript">“{e.quote}”</button> : null}
                                {e.note ? <span className="pt-sub" style={{ fontSize: 12.5 }}>{e.note}</span> : null}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </section>
                  ) : null}

                  <section className="pt-section">
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <h3 className="pt-label">Transcript</h3>
                      {card.call.transcript.length ? <input className="pt-search" type="search" placeholder="Search the transcript" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the transcript" /> : null}
                    </div>
                    {card.call.transcript_hidden_reason ? (
                      <div className="pt-card pt-sub">{card.call.transcript_hidden_reason}</div>
                    ) : card.call.transcript.length ? (
                      <>
                        <div className="pt-transcript">
                          {card.call.transcript.map((l, i) => {
                            if (q && !l.text.toLowerCase().includes(q.toLowerCase())) return null
                            return (
                              <div key={i} ref={(el) => { lineRefs.current[i] = el }} className={`pt-line ${l.speaker}${hit === i ? " hit" : ""}`}>
                                <span className="who">{l.speaker === "candidate" ? "Candidate" : "Recruiter"}</span>
                                <span><Highlight text={l.text} q={q} /></span>
                              </div>
                            )
                          })}
                        </div>
                        <p className="pt-sub" style={{ fontSize: 11.5 }}>Transcribed automatically and may contain errors — the recording is the record.</p>
                      </>
                    ) : <p className="pt-sub">No transcript for this call.</p>}
                  </section>
                </>
              ) : <div className="pt-card pt-sub">No AI screening call for this candidate.</div>
            ) : null}

            {tab === "resume" ? (
              <section className="pt-section">
                <div><a className="pt-btn" href={`/api/candidates/${c.id}/media?kind=resume&redirect=1`} target="_blank" rel="noopener noreferrer">Open resume</a></div>
                {card.resume_fit.summary ? <p>{card.resume_fit.summary}</p> : null}
                {card.resume_fit.must_haves.length ? (
                  <div className="pt-ev">
                    {card.resume_fit.must_haves.map((m, i) => (
                      <div className="pt-ev-row" key={i}>
                        <div style={{ fontWeight: 650 }}>{m.label}</div>
                        <div><span className={`pt-pill ${m.status === "met" ? "ok" : m.status === "partial" ? "warn" : m.status === "not_met" ? "bad" : "plain"}`}>{m.status === "met" ? "On CV" : m.status === "partial" ? "Partly" : m.status === "not_met" ? "Not on CV" : "Unclear"}</span></div>
                        <div className="pt-sub" style={{ fontSize: 12.5 }}>{m.quote ? `“${m.quote}”` : ""}</div>
                      </div>
                    ))}
                  </div>
                ) : null}
                {card.skills.length ? <p className="pt-sub" style={{ fontSize: 12.5 }}>Skills: {card.skills.join(" · ")}</p> : null}
              </section>
            ) : null}

            {tab === "profile" ? (
              <section className="pt-section">
                <div className="pt-facts">
                  {[
                    ["Current role", card.headline.current_role],
                    ["Company", card.headline.current_company],
                    ["Experience", card.headline.experience_years != null ? `${card.headline.experience_years} yrs` : null],
                    ["Location", card.headline.location],
                    ["Phone", card.contact.phone],
                    ["Email", card.contact.email],
                    ...card.facts.map((f) => [f.label, f.value]),
                    ["Shared with you", fmt(c.sharedAt)],
                  ].filter(([, v]) => v).map(([k, v]) => (
                    <div className="pt-fact" key={k as string}><div className="pt-label" style={{ fontSize: 10 }}>{k}</div><div className="pt-fact-v" style={{ userSelect: "all" }}>{v}</div></div>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </div>

        {c.status !== "withdrawn" && moves.length ? (
          <div className="pt-drawer-head" style={{ borderTop: "1px solid var(--pt-line)", borderBottom: 0, justifyContent: "flex-end", flexWrap: "wrap" }}>
            {moves.includes("rejected") ? <button className="pt-btn" onClick={() => onMove("rejected")}>Reject</button> : null}
            {moves.includes("on_hold") ? <button className="pt-btn ghost" onClick={() => onMove("on_hold")}>Hold</button> : null}
            {forward.map((m) => (
              <button key={m} className={`pt-btn ${m === forward[0] ? "ok" : ""}`} onClick={() => onMove(m)}>
                {m === "interview_r1" ? "Move to interview" : `Move to ${STAGE_LABEL[m]}`}
              </button>
            ))}
          </div>
        ) : null}
      </aside>
    </>
  )
}
