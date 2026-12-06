"use client"

import CallPlayer from "./CallPlayer"
import { Fragment, useEffect, useRef, useState } from "react"
import type { BoardCandidate } from "@/lib/data"
import type { ClientCard } from "@/lib/card/client-card"
import { ALLOWED_MOVES, MOVE_VERB, REJECT_REASONS, type Stage } from "@/lib/stages"
import { MATCH, ago, fmtDate, fmtWhen, initials, prettyName, statusLine } from "@/lib/candidate-ui"
import ResumeModal from "./ResumeModal"
import InterviewPanel from "./InterviewPanel"

const EVIDENCE: Record<string, string> = {
  verified: "Confirmed", partial: "Partly", contradicted: "Didn't match", not_answered: "No clear answer", declined: "Declined to say", not_asked: "Not covered",
}
const SOURCE: Record<string, string> = { application: "application", whatsapp: "WhatsApp", call: "call", resume: "CV" }
type Tab = "overview" | "resume" | "call" | "interviews"

const mmss = (sec: number | null) => (sec ? `${Math.floor(sec / 60)} min ${Math.round(sec % 60)} s` : null)
const digits = (s: string) => s.replace(/[^\d+]/g, "")

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return <>{text}</>
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>
}

export default function CandidateModal({
  c, card, position, onClose, onMove, onPrev, onNext, onUndo, onChanged,
}: {
  c: BoardCandidate
  card: ClientCard | null
  position: string
  onClose: () => void
  onMove: (to: Stage) => void
  onPrev: (() => void) | null
  onNext: (() => void) | null
  onUndo?: () => void
  onChanged?: () => void
}) {
  const startTab = (): Tab => (c.status === "interview_r1" || c.status === "interview_r2" || c.status === "offer" ? "interviews" : "overview")
  const [tab, setTab] = useState<Tab>(startTab)
  const [resume, setResume] = useState(false)
  const [q, setQ] = useState("")
  const [hit, setHit] = useState<number | null>(null)
  const lineRefs = useRef<(HTMLDivElement | null)[]>([])
  const ref = useRef<HTMLDivElement>(null)
  const moves = ALLOWED_MOVES[c.status] || []

  useEffect(() => { setTab(startTab()); setQ(""); setHit(null) }, [c.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { ref.current?.focus() }, [c.id])

  // Esc · J/K or ←/→ · I interview · R not a fit · H hold · focus stays inside.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (resume) return
      const t = e.target as HTMLElement
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)
      if (e.key === "Escape") { onClose(); return }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.key === "j" || e.key === "ArrowRight") && onNext) { e.preventDefault(); onNext() }
      else if ((e.key === "k" || e.key === "ArrowLeft") && onPrev) { e.preventDefault(); onPrev() }
      else if (e.key === "i") { const f = moves.find((m) => m !== "rejected" && m !== "on_hold"); if (f) onMove(f) }
      else if (e.key === "r" && moves.includes("rejected")) onMove("rejected")
      else if (e.key === "h" && moves.includes("on_hold")) onMove("on_hold")
      else if (e.key === "Tab" && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),input,textarea,audio,[tabindex]:not([tabindex='-1'])")
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose, onNext, onPrev, onMove, moves, resume])

  const rawHead = card?.headline || c.summary.headline
  const head = { ...rawHead, name: prettyName(rawHead.name) }
  const facts = card?.facts || c.summary.facts
  const phone = card?.contact.phone ? digits(card.contact.phone) : null
  const st = statusLine(c)
  const reason = c.reason ? REJECT_REASONS.find((r) => r.id === c.reason)?.label : null
  const forward = moves.filter((m) => m !== "rejected" && m !== "on_hold")
  const match = c.summary.verdict ? MATCH[c.summary.verdict] : null
  const asked = card ? card.call.evidence.filter((e) => e.status !== "not_asked") : []

  const openCall = () => {
    setTab("call")
    void fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "transcript_opened", shareCandidateId: c.id }) }).catch(() => {})
  }
  const showQuote = (quote: string) => {
    if (!card) return
    openCall()
    const idx = card.call.transcript.findIndex((l) => l.text.toLowerCase().includes(quote.toLowerCase().slice(0, 40)))
    if (idx < 0) return
    setHit(idx)
    setTimeout(() => lineRefs.current[idx]?.scrollIntoView({ behavior: "smooth", block: "center" }), 60)
  }

  const dl: [string, string | null][] = [
    ["Current role", [head.current_role, head.current_company && `at ${head.current_company}`].filter(Boolean).join(" ") || null],
    ["Experience", head.experience_years != null ? `${head.experience_years} years` : null],
    ["Location", head.location],
    ...facts.map((f) => [f.label, f.value] as [string, string]),
    ["Shared", fmtDate(c.sharedAt)],
  ]

  return (
    <div className="pt-scrim drawer" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pt-modal pt-drawer" role="dialog" aria-modal="true" aria-label={`${head.name}`} ref={ref} tabIndex={-1}>
        <div className="pt-modal-head">
          <span className="pt-small">{position}</span>
          <button className="pt-btn sm ghost" onClick={onPrev || undefined} disabled={!onPrev} title="Previous (K)">← Previous</button>
          <button className="pt-btn sm ghost" onClick={onNext || undefined} disabled={!onNext} title="Next (J)">Next →</button>
          <span style={{ marginLeft: "auto" }} />
          <button className="pt-btn sm" onClick={onClose} aria-label="Close">Close</button>
        </div>

        <div className="pt-modal-body">
          {/* left: who, facts, contact, decision */}
          <aside className="pt-side">
            <div className="pt-side-in">
              <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                <div className="pt-avatar" aria-hidden>{initials(head.name)}</div>
                <div style={{ minWidth: 0 }}>
                  <h2 className="pt-name">{head.name}</h2>
                  {match ? <div className="pt-small">{match} from the screening call</div> : null}
                </div>
              </div>
              <div>
                <span className={`pt-status ${st.tone}`}>{st.text}</span>
                {c.decidedAt && c.status !== "pending" ? (
                  <p className="pt-small" style={{ marginTop: 4 }}>
                    {c.decidedBy || "Your team"} · {ago(c.decidedAt)}{reason ? ` · ${reason}` : ""}{c.note ? ` · “${c.note}”` : ""}
                  </p>
                ) : null}
                {onUndo && c.undoUntil && new Date(c.undoUntil).getTime() > Date.now() ? <button className="pt-link" style={{ fontSize: 13, marginTop: 4 }} onClick={onUndo}>Undo this decision</button> : null}
                {c.updatedAt ? <p className="pt-small" style={{ marginTop: 4 }}>GatiHire updated this profile {ago(c.updatedAt)}</p> : null}
              </div>
              <dl className="pt-dl">
                {dl.filter(([, v]) => v).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}
              </dl>
              {card ? (
                <div className="pt-section" style={{ gap: 8 }}>
                  <span className="pt-label">Contact</span>
                  <div className="pt-contact">
                    {phone ? <a className="pt-btn sm" href={`tel:${phone}`}>Call</a> : null}
                    {phone ? <a className="pt-btn sm" href={`https://wa.me/${phone.replace(/^\+/, "")}`} target="_blank" rel="noopener noreferrer">WhatsApp</a> : null}
                    {card.contact.email ? <a className="pt-btn sm" href={`mailto:${card.contact.email}`}>Email</a> : null}
                  </div>
                  <span className="pt-small" style={{ userSelect: "all" }}>{[card.contact.phone, card.contact.email].filter(Boolean).join(" · ")}</span>
                </div>
              ) : null}
              <button className="pt-btn" onClick={() => setResume(true)}>View résumé</button>
            </div>

            {c.status !== "withdrawn" && moves.length ? (
              <div className="pt-side-foot">
                {forward.map((m, i) => (
                  <button key={m} className={`pt-btn ${i === 0 ? "primary lg" : ""}`} onClick={() => onMove(m)}>
                    {MOVE_VERB[m]}{i === 0 ? <span className="pt-kbd hide-sm">I</span> : null}
                  </button>
                ))}
                <div style={{ display: "flex", gap: 8 }}>
                  {moves.includes("on_hold") ? <button className="pt-btn" style={{ flex: 1 }} onClick={() => onMove("on_hold")}>Hold <span className="pt-kbd hide-sm">H</span></button> : null}
                  {moves.includes("rejected") ? <button className="pt-btn danger" style={{ flex: 1 }} onClick={() => onMove("rejected")}>Not a fit <span className="pt-kbd hide-sm">R</span></button> : null}
                </div>
              </div>
            ) : c.status === "withdrawn" ? (
              <div className="pt-side-foot"><p className="pt-small">GatiHire withdrew this candidate. They&apos;re no longer available.</p></div>
            ) : null}
          </aside>

          {/* right: the evidence */}
          <section className="pt-main">
            <div className="pt-mtabs" role="tablist">
              {([["overview", "Overview"], ["resume", "Résumé"], ["call", "Screening call"], ["interviews", c.status === "offer" ? "Interviews & offer" : "Interviews"]] as [Tab, string][]).map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} onClick={() => (id === "call" ? openCall() : setTab(id))}>{label}</button>
              ))}
            </div>
            <div className="pt-mbody">
              {!card ? (
                [120, 80, 160, 120].map((h, i) => <div key={i} className="pt-skel" style={{ height: h }} />)
              ) : tab === "overview" ? (
                <>
                  {card.brief ? (
                    <section className="pt-brief" aria-label="Summary">
                      <div className="pt-brief-head"><span className="pt-brief-k">Summary</span><span className="pt-small">{card.brief.basis === "cv" ? "From the CV" : "From the CV and screening call"}</span></div>
                      <p className="pt-brief-t">{card.brief.text}</p>
                      {card.brief.highlights.length || card.brief.watch.length ? (
                        <div className="pt-brief-cols">
                          {card.brief.highlights.length ? <ul className="pt-brief-l ok">{card.brief.highlights.map((x, i) => <li key={i}>{x}</li>)}</ul> : null}
                          {card.brief.watch.length ? <ul className="pt-brief-l check">{card.brief.watch.map((x, i) => <li key={i}>{x}</li>)}</ul> : null}
                        </div>
                      ) : null}
                    </section>
                  ) : null}
                  {card.hr_note ? (
                    <section className="pt-section">
                      <h3 className="pt-h3">Why we picked {head.name.split(" ")[0]}</h3>
                      <div className="pt-quote"><p>{card.hr_note}</p><span>Your GatiHire recruiter</span></div>
                    </section>
                  ) : null}

                  {card.call.available ? (
                    <section className="pt-section">
                      <div className="pt-section-head">
                        <h3 className="pt-h3">From the screening call</h3>
                        <button className="pt-link" style={{ fontSize: 13 }} onClick={openCall}>Listen / read transcript</button>
                      </div>
                      {card.call.summary ? <p style={{ color: "var(--ink2)" }}>{card.call.summary}</p> : null}
                      <div className="pt-two">
                        {card.call.strengths.length ? <div className="pt-card pt-pad"><p className="pt-label" style={{ marginBottom: 6 }}>Strengths</p><ul className="pt-bul">{card.call.strengths.slice(0, 5).map((x, i) => <li key={i}>{x}</li>)}</ul></div> : null}
                        {card.call.not_confirmed.length || card.call.concerns.length ? <div className="pt-card pt-pad"><p className="pt-label" style={{ marginBottom: 6 }}>Worth checking in your interview</p><ul className="pt-bul">{[...card.call.not_confirmed, ...card.call.concerns].slice(0, 5).map((x, i) => <li key={i}>{x}</li>)}</ul></div> : null}
                      </div>
                    </section>
                  ) : (
                    <div className="pt-banner gh">No screening call for this candidate. We shared them on their CV and our recruiter&apos;s review.</div>
                  )}

                  <section className="pt-section">
                    <div className="pt-section-head">
                      <h3 className="pt-h3">CV against your job</h3>
                      {card.resume_fit.score != null ? <span className="pt-small">Match score {card.resume_fit.score}/100</span> : null}
                    </div>
                    {card.resume_fit.pros.length || card.resume_fit.gaps.length ? (
                      <div className="pt-two">
                        {card.resume_fit.pros.length ? <div className="pt-card pt-pad"><p className="pt-label" style={{ marginBottom: 6 }}>Has</p><ul className="pt-bul">{card.resume_fit.pros.map((x, i) => <li key={i}>{x}</li>)}</ul></div> : null}
                        {card.resume_fit.gaps.length ? <div className="pt-card pt-pad"><p className="pt-label" style={{ marginBottom: 6 }}>Missing or unclear</p><ul className="pt-bul">{card.resume_fit.gaps.map((x, i) => <li key={i}>{x}</li>)}</ul></div> : null}
                      </div>
                    ) : <p className="pt-sub">{card.resume_fit.summary || "No CV analysis yet."}</p>}
                  </section>

                  {facts.length ? (
                    <section className="pt-section">
                      <h3 className="pt-h3">What they told us</h3>
                      <div className="pt-card">
                        <table className="pt-table2"><tbody>
                          {facts.map((f) => <tr key={f.label}><td style={{ width: "40%", color: "var(--mute)" }}>{f.label}</td><td style={{ fontWeight: 500 }}>{f.value}</td><td className="pt-small" style={{ textAlign: "right" }}>{f.source ? `via ${SOURCE[f.source] || f.source}` : ""}</td></tr>)}
                        </tbody></table>
                      </div>
                    </section>
                  ) : null}
                </>
              ) : tab === "resume" ? (
                <section className="pt-section">
                  <div className="pt-section-head">
                    <h3 className="pt-h3">Résumé</h3>
                    <button className="pt-btn primary" onClick={() => setResume(true)}>Open résumé</button>
                  </div>
                  {card.resume_fit.summary ? <p style={{ color: "var(--ink2)" }}>{card.resume_fit.summary}</p> : null}
                  {card.resume_fit.must_haves.length ? (
                    <div className="pt-card">
                      <table className="pt-table2">
                        <thead><tr><th>Your requirement</th><th>On the CV?</th><th>Where</th></tr></thead>
                        <tbody>
                          {card.resume_fit.must_haves.map((m, i) => (
                            <tr key={i}>
                              <td style={{ fontWeight: 500 }}>{m.label}</td>
                              <td><span className={`pt-status ${m.status === "met" ? "ok" : m.status === "not_met" ? "bad" : m.status === "partial" ? "you" : "plain"}`}>{m.status === "met" ? "Yes" : m.status === "partial" ? "Partly" : m.status === "not_met" ? "No" : "Unclear"}</span></td>
                              <td className="q">{m.quote ? `“${m.quote}”` : ""}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                  {card.skills.length ? <p className="pt-small">Skills: {card.skills.join(", ")}</p> : null}
                </section>
              ) : tab === "call" ? (
                card.call.available ? (
                  <>
                    <section className="pt-section">
                      <div className="pt-section-head"><h3 className="pt-h3">Recording</h3>{card.call.duration_sec ? <span className="pt-small">{mmss(card.call.duration_sec)}</span> : null}</div>
                      {card.call.recording_available ? (
                        <CallPlayer key={c.id} candidateId={c.id} knownDuration={card.call.duration_sec} />
                      ) : <p className="pt-sub">The recording isn&apos;t available for this call.</p>}
                    </section>
                    {card.call.summary || card.call.fit_assessment || card.call.strengths.length || card.call.concerns.length || card.call.not_confirmed.length ? (
                      <section className="pt-section">
                        <h3 className="pt-h3">Call summary</h3>
                        <div className="pt-card pt-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                          {card.call.summary ? <p style={{ color: "var(--ink)", lineHeight: 1.6 }}>{card.call.summary}</p> : null}
                          {card.call.fit_assessment ? <p style={{ color: "var(--ink2)" }}><b style={{ color: "var(--ink)" }}>Fit: </b>{card.call.fit_assessment}</p> : null}
                          {card.call.strengths.length || card.call.concerns.length || card.call.not_confirmed.length ? (
                            <div className="pt-brief-cols">
                              {card.call.strengths.length ? <div><p className="pt-label" style={{ marginBottom: 6 }}>Strengths</p><ul className="pt-brief-l ok">{card.call.strengths.map((x, i) => <li key={i}>{x}</li>)}</ul></div> : null}
                              {card.call.concerns.length || card.call.not_confirmed.length ? <div><p className="pt-label" style={{ marginBottom: 6 }}>Check in your interview</p><ul className="pt-brief-l check">{[...card.call.concerns, ...card.call.not_confirmed].map((x, i) => <li key={i}>{x}</li>)}</ul></div> : null}
                            </div>
                          ) : null}
                        </div>
                      </section>
                    ) : null}
                    {asked.length ? (
                      <section className="pt-section">
                        <h3 className="pt-h3">What the call checked</h3>
                        <div className="pt-card">
                          <table className="pt-table2">
                            <thead><tr><th>Question</th><th>Result</th><th>In their words</th></tr></thead>
                            <tbody>
                              {asked.map((e, i) => (
                                <tr key={i}>
                                  <td style={{ fontWeight: 500 }}>{e.label}</td>
                                  <td><span className={`pt-status ${e.status === "verified" ? "ok" : e.status === "contradicted" ? "bad" : e.status === "partial" ? "you" : "plain"}`}>{EVIDENCE[e.status] || e.status}</span></td>
                                  <td>{e.quote ? <button className="q" onClick={() => showQuote(e.quote!)} title="Show in transcript">“{e.quote}”</button> : <span className="pt-small">{e.note || ""}</span>}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    ) : null}
                    <section className="pt-section">
                      <div className="pt-section-head">
                        <h3 className="pt-h3">Transcript</h3>
                        {card.call.transcript.length ? <input className="pt-search" style={{ width: 220 }} type="search" placeholder="Search the transcript" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the transcript" /> : null}
                      </div>
                      {card.call.transcript_hidden_reason ? <div className="pt-banner gh">{card.call.transcript_hidden_reason}</div> : card.call.transcript.length ? (
                        <div className="pt-card pt-transcript">
                          {card.call.transcript.map((l, i) => (q && !l.text.toLowerCase().includes(q.toLowerCase()) ? null : (
                            <div key={i} ref={(el) => { lineRefs.current[i] = el }} className={`pt-line ${l.speaker}${hit === i ? " hit" : ""}`}>
                              <span className="who">{l.speaker === "candidate" ? head.name.split(" ")[0] : "GatiHire"}</span>
                              <span><Highlight text={l.text} q={q} /></span>
                            </div>
                          )))}
                        </div>
                      ) : <p className="pt-sub">No transcript for this call.</p>}
                      <p className="pt-small">Transcribed automatically. The recording is the reference.</p>
                    </section>
                  </>
                ) : <div className="pt-banner gh">This candidate wasn&apos;t screened by a call.</div>
              ) : (
                <InterviewPanel c={c} name={head.name} onMove={onMove} onChanged={onChanged || (() => {})} />
              )}
            </div>
          </section>
        </div>
      </div>
      {resume ? <ResumeModal id={c.id} name={head.name} onClose={() => setResume(false)} /> : null}
    </div>
  )
}
