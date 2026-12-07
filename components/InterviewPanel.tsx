"use client"

import { Stars } from "./NotesPanel"
import { useCallback, useEffect, useState } from "react"
import type { BoardCandidate, InterviewDetail } from "@/lib/data"
import type { Stage } from "@/lib/stages"
import { DEFAULT_DURATION, OUTCOMES, fmtIst, fmtRange } from "@/lib/interview"
import { interviewTimeline } from "@/lib/interviewTimeline"
import SlotPicker, { defaultDrafts, draftsProblem, draftsToSlots, type SlotDraft } from "./SlotPicker"

const MODE: Record<string, string> = { video: "Video call", phone: "Phone call", in_person: "In person" }
const roundName = (n: number) => (n >= 2 ? "Second interview" : "First interview")
const isLink = (s: string) => /^https?:\/\//i.test(s)

function Details({ iv }: { iv: InterviewDetail }) {
  const gatiMeet = iv.mode === "video" && iv.host !== "own"
  return (
    <p className="pt-small">
      {[iv.mode ? (gatiMeet ? "Google Meet (set up by GatiHire)" : MODE[iv.mode] || iv.mode) : null, iv.interviewer ? `with ${iv.interviewer}` : null].filter(Boolean).join(" · ")}
      {iv.meetLink ? null : iv.location ? <> · {isLink(iv.location) ? <a className="pt-link" href={iv.location} target="_blank" rel="noopener noreferrer">join link</a> : iv.location}</> : gatiMeet && iv.status === "confirmed" ? " · link coming in your calendar invite" : null}
    </p>
  )
}

/** Join opens 15 minutes before; until then the button says when. */
function JoinMeet({ link, start }: { link: string; start: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t) }, [])
  const open = now >= Date.parse(start) - 15 * 60_000
  return open
    ? <a className="pt-btn primary" href={link} target="_blank" rel="noopener noreferrer">Join Google Meet</a>
    : <a className="pt-btn" href={link} target="_blank" rel="noopener noreferrer" title="You can open it any time; the interview starts at the time above">Google Meet link</a>
}

export default function InterviewPanel({ c, name, onMove, onChanged }: {
  c: BoardCandidate
  name: string
  onMove: (to: Stage) => void
  onChanged: () => void
}) {
  const [list, setList] = useState<InterviewDetail[] | null>(null)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [mode, setMode] = useState<"none" | "times" | "reschedule">("none")
  const [drafts, setDrafts] = useState<SlotDraft[]>(defaultDrafts())
  const [duration, setDuration] = useState(DEFAULT_DURATION)
  const [reason, setReason] = useState("")
  const [pick, setPick] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [score, setScore] = useState(0)
  const [scoreNote, setScoreNote] = useState("")
  const [offer, setOffer] = useState<{ response: "accepted" | "declined" | null; joining: string; note: string }>({ response: null, joining: "", note: "" })
  const first = name.split(" ")[0]

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/candidates/${c.id}/interview`, { cache: "no-store" })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || "Couldn't load interviews.")
      setList(j.interviews)
    } catch (e: any) { setLoadErr(e.message) }
  }, [c.id])
  useEffect(() => { setList(null); setMode("none"); setMsg(null); void load() }, [load])

  const act = async (body: Record<string, unknown>, success: string) => {
    setBusy(true); setMsg(null)
    try {
      // Interview scorecard (optional) goes with the feedback.
      if (body.action === "feedback" && (score || scoreNote.trim()) && live) {
        await fetch(`/api/candidates/${c.id}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "scorecard", rating: score || null, body: scoreNote, interviewId: live.id }) }).catch(() => {})
        setScore(0); setScoreNote("")
      }
      const r = await fetch(`/api/candidates/${c.id}/interview`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setMsg({ ok: false, text: j.error || "Couldn't save. Try again." }); return null }
      setMsg({ ok: true, text: success }); setMode("none")
      await load(); onChanged()
      return j
    } catch { setMsg({ ok: false, text: "You seem to be offline. Nothing was saved." }); return null } finally { setBusy(false) }
  }

  if (loadErr) return <div className="pt-banner">{loadErr}</div>
  if (!list) return <div className="pt-skel" style={{ height: 160 }} />

  const live = [...list].reverse().find((x) => x.status !== "cancelled") || null
  const dur = live?.durationMin || DEFAULT_DURATION
  const now = Date.now()
  const past = live?.status === "confirmed" && live.chosenStart ? Date.parse(live.chosenStart) + 60 * 60_000 < now : false
  const slotErr = mode !== "none" ? draftsProblem(drafts) : null

  const times = (
    <div className="pt-card pt-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <SlotPicker value={drafts} onChange={setDrafts} disabled={busy} duration={duration} onDuration={setDuration} />
      {mode === "reschedule" ? <input className="pt-input" placeholder="Reason for the change (optional)" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} /> : null}
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button className="pt-btn ghost" onClick={() => setMode("none")} disabled={busy}>Cancel</button>
        <button className="pt-btn primary" disabled={busy || !!slotErr} onClick={() => act({ action: "new_times", slots: draftsToSlots(drafts), reason, durationMin: duration }, `Sent to ${first}. You'll both get a calendar invite once they pick a time.`)}>{busy ? "Sending…" : "Send times"}</button>
      </div>
    </div>
  )

  return (
    <section className="pt-section" style={{ gap: 18 }}>
      {msg ? <div className={`pt-banner ${msg.ok ? "ok" : ""}`} role="status">{msg.text}</div> : null}

      {/* ── what needs doing now ── */}
      {c.status === "offer" ? (
        c.offerResponse ? (
          <div className="pt-banner ok">Offer {c.offerResponse}{c.joiningDate ? ` · joining ${new Date(c.joiningDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ""}. GatiHire has been told.</div>
        ) : (
          <div className="pt-card pt-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <h3 className="pt-h3">Did {first} accept the offer?</h3>
            <div className="pt-chips">
              <button className="pt-chip" aria-pressed={offer.response === "accepted"} onClick={() => setOffer({ ...offer, response: "accepted" })}>Accepted</button>
              <button className="pt-chip" aria-pressed={offer.response === "declined"} onClick={() => setOffer({ ...offer, response: "declined" })}>Declined</button>
            </div>
            {offer.response === "accepted" ? <label className="pt-field"><span>Joining date</span><input className="pt-input" type="date" value={offer.joining} onChange={(e) => setOffer({ ...offer, joining: e.target.value })} /></label> : null}
            {offer.response ? <input className="pt-input" placeholder={offer.response === "declined" ? "Why did they decline? (optional)" : "Anything we should know? (optional)"} value={offer.note} maxLength={500} onChange={(e) => setOffer({ ...offer, note: e.target.value })} /> : null}
            <div><button className="pt-btn primary" disabled={!offer.response || busy} onClick={() => act({ action: "offer_response", response: offer.response, joiningDate: offer.joining || null, note: offer.note }, "Saved. GatiHire has been told.")}>Save</button></div>
          </div>
        )
      ) : null}

      {live && (c.status === "interview_r1" || c.status === "interview_r2") ? (
        <div className="pt-card pt-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h3 className="pt-h3">{roundName(live.round)}</h3>

          {live.status === "confirmed" && !past ? (
            <>
              <p style={{ fontSize: 16, fontWeight: 600 }}>{fmtRange(live.chosenStart!, dur)} <span className="pt-small">IST</span></p>
              <Details iv={live} />
              {live.inviteSent ? <p className="pt-small">GatiHire sent a Google Calendar invite to you, your team and the candidate.</p> : null}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {live.meetLink ? <JoinMeet link={live.meetLink} start={live.chosenStart!} /> : null}
                {live.inviteSent ? null : <a className="pt-btn" href={`/api/interviews/${live.id}/ics`}>Add to calendar</a>}
                <button className="pt-btn ghost" onClick={() => { setDrafts(defaultDrafts()); setMode("reschedule") }}>Reschedule</button>
              </div>
              {mode === "reschedule" ? times : null}
            </>
          ) : live.status === "confirmed" && past ? (
            <>
              <p>How did the interview on {fmtIst(live.chosenStart!)} go?</p>
              <div className="pt-score">
                <span className="pt-small">Your rating <span style={{ color: "var(--mute)" }}>(optional)</span></span>
                <Stars value={score} onChange={setScore} size={22} />
                <input className="pt-input" value={scoreNote} maxLength={500} onChange={(e) => setScoreNote(e.target.value)} placeholder="One line for your team, e.g. strong on routing, weak on Excel" />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 8 }}>
                {c.status === "interview_r1" ? <button className="pt-btn primary" disabled={busy} onClick={async () => { if (await act({ action: "feedback", outcome: "advance" }, "Noted.")) onMove("interview_r2") }}>Next round</button> : null}
                <button className="pt-btn primary" disabled={busy} onClick={async () => { if (await act({ action: "feedback", outcome: "offer" }, "Noted.")) onMove("offer") }}>Make an offer</button>
                <button className="pt-btn danger" disabled={busy} onClick={async () => { if (await act({ action: "feedback", outcome: "not_selected" }, "Noted.")) onMove("rejected") }}>Not selected</button>
                <button className="pt-btn" disabled={busy} onClick={() => act({ action: "feedback", outcome: "candidate_no_show" }, `Noted. GatiHire will call ${first} about the missed interview.`)}>{first} didn&apos;t join</button>
                <button className="pt-btn" disabled={busy} onClick={() => act({ action: "feedback", outcome: "client_no_show" }, "Noted. Pick new times below.")}>We couldn&apos;t make it</button>
              </div>
            </>
          ) : live.status === "reschedule_requested" ? (
            <>
              <div className="pt-banner">
                {live.outcome === "candidate_no_show" ? `${first} didn't join. Try once more, or close it.` : live.rescheduleBy === "client" ? "Pick new times that suit you." : `${first} can't make those times${live.rescheduleReason ? ` (“${live.rescheduleReason}”)` : ""}. Pick new ones.`}
              </div>
              {mode === "times" ? times : (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="pt-btn primary" onClick={() => { setDrafts(defaultDrafts()); setMode("times") }}>Choose new times</button>
                  {live.outcome === "candidate_no_show" ? <button className="pt-btn danger" onClick={() => onMove("rejected")}>Not a fit</button> : null}
                </div>
              )}
            </>
          ) : live.status === "needs_scheduling" && live.offeredSlots.length ? (
            <>
              <p>{first} is free at these times. Pick the one that suits you:</p>
              <div className="pt-chips" role="radiogroup">
                {live.offeredSlots.map((s) => <button key={s.start} role="radio" aria-checked={pick === s.start} className="pt-chip" aria-pressed={pick === s.start} onClick={() => setPick(s.start)}>{fmtRange(s.start, dur)}</button>)}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="pt-btn primary" disabled={!pick || busy} onClick={() => act({ action: "pick", start: pick }, "Confirmed. It's on your calendar invite.")}>Confirm this time</button>
                <button className="pt-btn ghost" onClick={() => { setDrafts(defaultDrafts()); setMode("times") }}>Suggest other times</button>
              </div>
              {mode === "times" ? times : null}
            </>
          ) : live.status === "completed" ? (
            <>
              <div className="pt-banner ok">Interview done{live.outcome ? ` · ${(OUTCOMES.find((o) => o.id === live.outcome)?.label || live.outcome).toLowerCase()}` : ""}{live.chosenStart ? ` · ${fmtRange(live.chosenStart, dur)}` : ""}</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {live.outcome === "advance" && c.status === "interview_r1" ? <button className="pt-btn primary" onClick={() => onMove("interview_r2")}>Move to second interview</button> : null}
                {live.outcome === "offer" ? <button className="pt-btn primary" onClick={() => onMove("offer")}>Make an offer</button> : null}
                {live.outcome === "not_selected" ? <button className="pt-btn danger" onClick={() => onMove("rejected")}>Mark not a fit</button> : null}
                {!live.outcome ? <span className="pt-small">Tell us how it went using the buttons below.</span> : null}
              </div>
            </>
          ) : (
            <>
              <div className="pt-banner gh">
                {live.status === "needs_scheduling" ? `Waiting for ${first} to share their free times. We'll email you to pick one.` : `Waiting for ${first} to pick one of your times. You'll both get a calendar invite.`}
              </div>
              {live.proposedSlots.length ? <p className="pt-small">Your times: {live.proposedSlots.map((s) => fmtRange(s.start, dur)).join(" · ")} (IST)</p> : null}
              <Details iv={live} />
              {mode === "times" ? times : <div><button className="pt-link" style={{ fontSize: 13 }} onClick={() => { setDrafts(defaultDrafts()); setMode("times") }}>Change my times</button></div>}
            </>
          )}
        </div>
      ) : null}

      {/* ── timeline ── */}
      <div className="pt-section" style={{ gap: 10 }}>
        <h3 className="pt-h3">Interview timeline</h3>
        {list.length ? (
          [...list].reverse().map((iv) => (
            <div key={iv.id} className="pt-card pt-pad pt-ivtl">
              <div className="pt-ivtl-h"><b>{roundName(iv.round)}</b>{iv.status === "cancelled" ? <span className="pt-status muted">Cancelled</span> : null}</div>
              <ol>
                {interviewTimeline(iv).map((st) => (
                  <li key={st.key} className={st.state}>
                    <span className="dot" aria-hidden>{st.state === "done" ? "✓" : st.state === "off" ? "✕" : ""}</span>
                    <div>
                      <div className="t">{st.label}</div>
                      {st.detail || st.at ? <div className="pt-small">{[st.detail, st.at ? fmtIst(st.at) : null].filter(Boolean).join(" · ")}</div> : null}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ))
        ) : (
          <p className="pt-sub">No interviews yet. Choose <b>Interview</b> and suggest a few times. {first} picks one and everyone gets the invite.</p>
        )}
      </div>
    </section>
  )
}
