"use client"

import CopyField from "./CopyField"
import CallPlayer from "./CallPlayer"
import { Fragment, useEffect, useRef, useState } from "react"
import type { BoardCandidate } from "@/lib/data"
import type { ClientCard } from "@/lib/card/client-card"
import { ALLOWED_MOVES, MOVE_VERB, REJECT_REASONS, STAGE_LABEL, type Stage } from "@/lib/stages"
import { ago, fmtDate, fmtWhen, initials, prettyName, statusLine } from "@/lib/candidate-ui"
import { snapshot } from "@/lib/snapshot"
import { FactChips, Signals } from "./Snapshot"
import { Icon } from "./Icon"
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
  const asked = card ? card.call.evidence.filter((e) => e.status !== "not_asked") : []

  const logContact = (type: string) => { void fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, shareCandidateId: c.id }) }).catch(() => {}) }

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

  const snap = snapshot({ ...c.summary, hr_note: c.hrNote })
  const factRows = facts.filter((f) => f.value)

  return (
    <div className="pt-scrim drawer" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pt-modal pt-drawer pt-prof" role="dialog" aria-modal="true" aria-label={`${head.name}`} ref={ref} tabIndex={-1}>
        <header className="pt-prof-head">
          <div className="pt-prof-nav">
            <button className="pt-iconbtn" onClick={onPrev || undefined} disabled={!onPrev} title="Previous (K)" aria-label="Previous candidate">‹</button>
            <span className="pt-small">{position}</span>
            <button className="pt-iconbtn" onClick={onNext || undefined} disabled={!onNext} title="Next (J)" aria-label="Next candidate">›</button>
            <span style={{ marginLeft: "auto" }} />
            <button className="pt-btn sm" onClick={onClose} aria-label="Close">Close</button>
          </div>
          <div className="pt-hero2">
            <div className="pt-avatar lg" aria-hidden>{initials(head.name)}</div>
            <div className="pt-hero2-main">
              <div className="pt-hero2-top">
                <h2 className="pt-name">{head.name}</h2>
                <span className={`pt-status ${st.tone}`}>{st.text}</span>
              </div>
              <p className="pt-hero2-role">{snap.role || "Role not stated"}</p>
              <Signals s={snap} size="lg" />
              <FactChips s={snap} />
            </div>
            <div className="pt-hero2-act">
              {phone ? <a className="pt-iconbtn lg" href={`tel:${phone}`} title={`Call ${card?.contact.phone}`} aria-label="Call"><Icon name="phone" /></a> : null}
              {phone ? <a className="pt-iconbtn lg" href={`https://wa.me/${phone.replace(/^\+/, "")}`} target="_blank" rel="noopener noreferrer" title="WhatsApp" aria-label="WhatsApp"><Icon name="chat" /></a> : null}
              {card?.contact.email ? <a className="pt-iconbtn lg" href={`mailto:${card.contact.email}`} title={card.contact.email} aria-label="Email"><Icon name="mail" /></a> : null}
              <button className="pt-btn sm" onClick={() => setResume(true)}>View CV</button>
            </div>
          </div>
        </header>

        <div className="pt-prof-body">
          <section className="pt-main">
            <div className="pt-mtabs" role="tablist">
              {([["overview", "Overview"], ["resume", "CV"], ["call", "Screening call"], ["interviews", c.status === "offer" ? "Interviews & offer" : "Interviews"]] as [Tab, string][]).map(([id, label]) => (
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
                  <section className="pt-section">
                    <div className="pt-section-head">
                      <h3 className="pt-h3">Match with your job</h3>
                      <button className="pt-link" style={{ fontSize: 13 }} onClick={() => setTab("resume")}>See CV details</button>
                    </div>
                    <div className="pt-card pt-pad pt-match">
                      {snap.cv ? (
                        <div className="pt-match-row">
                          <span className="pt-match-k">CV match</span>
                          <div className="pt-meter" aria-hidden><i className={snap.cv?.band} style={{ width: `${Math.max(4, Math.min(100, snap.cv.score))}%` }} /></div>
                          <b>{snap.cv.score}%</b>
                        </div>
                      ) : null}
                      <div className="pt-match-row">
                        <span className="pt-match-k">Screening call</span>
                        <span>{snap.call ? <span className={`pt-call ${snap.call.tone}`}><i aria-hidden />{snap.call.label}</span> : <span className="pt-small">No call. Shared on the CV and our recruiter&apos;s review.</span>}</span>
                      </div>
                      {(card.resume_fit.must_haves || []).length ? (
                        <ul className="pt-musts">
                          {(card.resume_fit.must_haves || []).map((m, i) => <li key={i} className={m.status}><span aria-hidden>{m.status === "met" ? "✓" : m.status === "partial" ? "½" : m.status === "not_met" ? "✕" : "?"}</span>{m.label}</li>)}
                        </ul>
                      ) : null}
                      {(card.resume_fit.pros || []).length || (card.resume_fit.gaps || []).length ? (
                        <div className="pt-brief-cols" style={{ marginTop: 4 }}>
                          {(card.resume_fit.pros || []).length ? <div><p className="pt-label" style={{ marginBottom: 6 }}>On the CV</p><ul className="pt-brief-l ok">{(card.resume_fit.pros || []).slice(0, 4).map((x, i) => <li key={i}>{x}</li>)}</ul></div> : null}
                          {(card.resume_fit.gaps || []).length ? <div><p className="pt-label" style={{ marginBottom: 6 }}>Missing or unclear</p><ul className="pt-brief-l check">{(card.resume_fit.gaps || []).slice(0, 4).map((x, i) => <li key={i}>{x}</li>)}</ul></div> : null}
                        </div>
                      ) : null}
                    </div>
                  </section>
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

                </>
              ) : tab === "resume" ? (
                <section className="pt-section">
                  <div className="pt-section-head">
                    <h3 className="pt-h3">Résumé</h3>
                    <button className="pt-btn primary" onClick={() => setResume(true)}>Open résumé</button>
                  </div>
                  {card.resume_fit.summary ? <p style={{ color: "var(--ink2)" }}>{card.resume_fit.summary}</p> : null}
                  {(card.resume_fit.must_haves || []).length ? (
                    <div className="pt-card">
                      <table className="pt-table2">
                        <thead><tr><th>Your requirement</th><th>On the CV?</th><th>Where</th></tr></thead>
                        <tbody>
                          {(card.resume_fit.must_haves || []).map((m, i) => (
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

          <aside className="pt-rail" aria-label="Key facts">
            {card && (card.contact.phone || card.contact.email) ? (
              <section>
                <h3 className="pt-rail-h">Contact</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {card.contact.phone ? (
                    <CopyField label="Phone" value={card.contact.phone} icon="phone" onCopy={() => logContact("phone_copied")}
                      actions={phone ? [{ href: `tel:${phone}`, label: "Call", icon: "phone" }, { href: `https://wa.me/${phone.replace(/^\+/, "")}`, label: "WhatsApp", icon: "chat", external: true }] : []} />
                  ) : null}
                  {card.contact.email ? (
                    <CopyField label="Email" value={card.contact.email} icon="mail" onCopy={() => logContact("email_copied")}
                      actions={[{ href: `mailto:${card.contact.email}`, label: "Email", icon: "mail" }]} />
                  ) : null}
                </div>
              </section>
            ) : null}
            {factRows.length || head.experience_years != null ? (
              <section>
                <h3 className="pt-rail-h">Key facts</h3>
                <dl className="pt-rail-dl">
                  {head.experience_years != null && head.experience_years > 0 ? <><dt>Experience</dt><dd>{head.experience_years} years</dd></> : null}
                  {head.location ? <><dt>Location</dt><dd>{head.location}</dd></> : null}
                  {factRows.map((f) => <Fragment key={f.label}><dt>{f.label}</dt><dd>{f.value}{(f as any).source ? <small>{SOURCE[(f as any).source] || (f as any).source}</small> : null}</dd></Fragment>)}
                </dl>
              </section>
            ) : null}
            {card?.skills.length ? (
              <section>
                <h3 className="pt-rail-h">Skills</h3>
                <div className="pt-skillchips">{card.skills.slice(0, 14).map((x) => <span key={x}>{x}</span>)}</div>
              </section>
            ) : null}
            <section>
              <h3 className="pt-rail-h">History</h3>
              <ol className="pt-hist">
                <li><b>Shared by GatiHire</b><span>{fmtDate(c.sharedAt)}</span></li>
                {c.updatedAt ? <li><b>Profile updated</b><span>{ago(c.updatedAt)}</span></li> : null}
                {c.decidedAt && c.status !== "pending" ? <li><b>{STAGE_LABEL[c.status] || c.status}{reason ? ` · ${reason}` : ""}</b><span>{c.decidedBy || "Your team"} · {ago(c.decidedAt)}</span>{c.note ? <em>“{c.note}”</em> : null}{onUndo && c.undoUntil && new Date(c.undoUntil).getTime() > Date.now() ? <button className="pt-link" style={{ fontSize: 13 }} onClick={onUndo}>Undo</button> : null}</li> : null}
              </ol>
            </section>
          </aside>
        </div>

        {c.status !== "withdrawn" && moves.length ? (
          <footer className="pt-decide">
            {forward.map((m, i) => (
              <button key={m} className={`pt-btn ${i === 0 ? "primary" : ""}`} onClick={() => onMove(m)}>
                {MOVE_VERB[m]}{i === 0 ? <span className="pt-kbd hide-sm">I</span> : null}
              </button>
            ))}
            {moves.includes("on_hold") ? <button className="pt-btn" onClick={() => onMove("on_hold")}>Hold <span className="pt-kbd hide-sm">H</span></button> : null}
            {moves.includes("rejected") ? <button className="pt-btn danger" onClick={() => onMove("rejected")}>Not a fit <span className="pt-kbd hide-sm">R</span></button> : null}
            <span className="pt-small hide-sm" style={{ marginLeft: "auto" }}>J / K to move between candidates</span>
          </footer>
        ) : c.status === "withdrawn" ? (
          <footer className="pt-decide"><span className="pt-small">GatiHire withdrew this candidate. They&apos;re no longer available.</span></footer>
        ) : null}
      </div>
      {resume ? <ResumeModal id={c.id} name={head.name} onClose={() => setResume(false)} /> : null}
    </div>
  )
}
