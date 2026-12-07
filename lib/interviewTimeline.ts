import { OUTCOMES, fmtRange } from "./interview"

/** The fields the timeline reads (a subset of InterviewDetail). */
export type TimelineInput = {
  status: string
  createdAt: string
  createdBy: string | null
  candidateNotifiedAt: string | null
  candidateResponse: string | null
  candidateRespondedAt: string | null
  confirmedAt: string | null
  chosenStart: string | null
  durationMin: number
  inviteSent: boolean
  outcome: string | null
  outcomeNote: string | null
  outcomeAt: string | null
  updatedAt: string | null
}

export type Step = { key: string; label: string; detail?: string | null; at: string | null; state: "done" | "now" | "todo" | "off" }

/** Requested → times sent → candidate's answer → confirmed → interview → feedback (7 Dec). */
export function interviewTimeline(iv: TimelineInput, now = Date.now()): Step[] {
  const out: Step[] = []
  const cancelled = iv.status === "cancelled"
  out.push({ key: "req", label: "Interview requested", detail: iv.createdBy ? `by ${iv.createdBy}` : null, at: iv.createdAt, state: "done" })

  if (iv.candidateNotifiedAt) out.push({ key: "sent", label: "Times sent to the candidate", detail: "By email and WhatsApp", at: iv.candidateNotifiedAt, state: "done" })
  else if (!cancelled && !iv.confirmedAt) out.push({ key: "sent", label: iv.status === "needs_scheduling" ? "GatiHire is asking the candidate when they're free" : "Sending times to the candidate", at: null, state: "now" })

  const resp = iv.candidateResponse
  if (resp === "picked") out.push({ key: "resp", label: "Candidate picked a time", at: iv.candidateRespondedAt, state: "done" })
  else if (resp === "suggested") out.push({ key: "resp", label: "Candidate suggested other times", at: iv.candidateRespondedAt, state: "done" })
  else if (resp === "cant_make_it") out.push({ key: "resp", label: "Candidate can't make these times", at: iv.candidateRespondedAt, state: "done" })
  else if (resp === "not_interested") out.push({ key: "resp", label: "Candidate is no longer interested", at: iv.candidateRespondedAt, state: "off" })
  else if (!cancelled && iv.status === "proposed" && iv.candidateNotifiedAt) out.push({ key: "resp", label: "Waiting for the candidate to pick a time", at: null, state: "now" })

  const range = iv.chosenStart ? fmtRange(iv.chosenStart, iv.durationMin) : null
  if (iv.confirmedAt && range) out.push({ key: "conf", label: `Confirmed for ${range}`, detail: iv.inviteSent ? "Calendar invite sent to everyone" : null, at: iv.confirmedAt, state: "done" })
  else if (!cancelled) out.push({ key: "conf", label: "Time confirmed", at: null, state: "todo" })

  if (cancelled) {
    out.push({ key: "cancel", label: "Interview cancelled", at: iv.updatedAt, state: "off" })
    return out
  }

  const ended = iv.chosenStart ? Date.parse(iv.chosenStart) + iv.durationMin * 60_000 <= now : false
  const started = iv.chosenStart ? Date.parse(iv.chosenStart) <= now : false
  if (range && iv.status !== "reschedule_requested") {
    out.push({ key: "iv", label: ended ? "Interview held" : started ? "Interview in progress" : "Interview", detail: range, at: null, state: ended ? "done" : iv.confirmedAt ? "now" : "todo" })
  } else out.push({ key: "iv", label: iv.status === "reschedule_requested" ? "Being rescheduled" : "Interview", at: null, state: iv.status === "reschedule_requested" ? "now" : "todo" })

  if (iv.outcome) {
    const label = OUTCOMES.find((o) => o.id === iv.outcome)?.label || iv.outcome
    out.push({ key: "fb", label: `Feedback: ${label}`, detail: iv.outcomeNote ? `“${iv.outcomeNote}”` : null, at: iv.outcomeAt, state: "done" })
  } else out.push({ key: "fb", label: ended ? "Your feedback is due" : "Feedback", at: null, state: ended ? "now" : "todo" })
  return out
}
