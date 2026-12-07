import { flagInvites, pingEvent } from "@/lib/adminSync"
import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer, noStore } from "@/lib/http"
import { bumpVersion, candidateInterviews, currentInterview, getOwned, logEvent } from "@/lib/data"
import { OUTCOMES, fmtIst, parseDuration, validateSlots } from "@/lib/interview"
import { decisionRL } from "@/lib/rateLimit"
import { notifyHr } from "@/lib/notify"

export const runtime = "nodejs"

/** The candidate's interview history, oldest first. */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  const list = await candidateInterviews(viewer.clientId, params.id)
  if (!list) return NextResponse.json({ error: "This candidate isn't shared with you." }, { status: 404 })
  return NextResponse.json({ interviews: list }, noStore)
}

/**
 * Client actions on the current interview:
 *  new_times      { slots, reason? }  — first request, after "candidate can't make it", or to reschedule
 *  pick           { start }           — choose one of the times GatiHire offered
 *  feedback       { outcome, note? }  — after the interview
 *  offer_response { response: accepted|declined, joiningDate?, note? }
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  if (!(await decisionRL.limit(viewer.contactId)).success) return NextResponse.json({ error: "Too many changes in a minute. Wait a moment." }, { status: 429 })
  const owned = await getOwned(viewer.clientId, params.id)
  if (!owned) return NextResponse.json({ error: "This candidate isn't shared with you." }, { status: 404 })
  const { row, share, job } = owned as any
  const name = row.name || "the candidate"
  const first = String(name).split(" ")[0]
  const jobTitle = String(job?.title || "the role").trim()
  const body: any = await req.json().catch(() => ({}))
  const action = String(body?.action || "")
  const now = new Date().toISOString()
  const done = async (type: string, meta: Record<string, unknown>, hr: { subject: string; lines: string[]; next?: string }) => {
    await logEvent({ clientId: viewer.clientId, contactId: viewer.contactId, actorEmail: viewer.email, type, shareCandidateId: row.id, shareId: share?.id, meta }).catch(() => {})
    await bumpVersion(viewer.clientId)
    // Scheduling events (new times, picks) are emailed to HR by admin's flow; don't double up.
    if (!["interview_new_times", "interview_reschedule", "interview_picked"].includes(type)) void notifyHr({ job, ...hr }).catch(() => {})
  }

  if (action === "offer_response") {
    if (row.status !== "offer") return NextResponse.json({ error: "This candidate doesn't have an offer." }, { status: 409 })
    const response = body?.response === "accepted" ? "accepted" : body?.response === "declined" ? "declined" : null
    if (!response) return NextResponse.json({ error: "Tell us whether they accepted or declined." }, { status: 400 })
    const joining = typeof body?.joiningDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.joiningDate) ? body.joiningDate : null
    const note = typeof body?.note === "string" ? body.note.trim().slice(0, 500) || null : null
    await supabaseAdmin.from("shortlist_share_candidates").update({ offer_response: response, offer_response_at: now, joining_date: joining, offer_response_note: note }).eq("id", row.id)
    if (response === "accepted" && row.application_id) {
      await supabaseAdmin.from("applications").update({ status: "hired" }).eq("id", row.application_id).eq("status", "offer")
    }
    await done(`offer_${response}`, { joiningDate: joining, note }, {
      subject: `${viewer.clientName}: ${name} ${response} the offer · ${jobTitle}`,
      lines: [`${viewer.name} says ${name} ${response} the offer for ${jobTitle}.`, joining ? `Joining date: ${joining}` : "", note ? `Note: “${note}”` : ""].filter(Boolean),
      next: response === "accepted" ? "Confirm joining with the candidate." : "Ask the client if they want more candidates.",
    })
    return NextResponse.json({ ok: true })
  }

  const iv = await currentInterview(row.id)
  if (!iv) return NextResponse.json({ error: "There's no interview for this candidate yet." }, { status: 404 })
  const round = Number(iv.round) >= 2 ? "second" : "first"

  if (action === "new_times") {
    const v = validateSlots(body?.slots)
    if ("error" in v) return NextResponse.json({ error: v.error }, { status: 400 })
    if (!v.slots.length) return NextResponse.json({ error: "Give at least one time." }, { status: 400 })
    const wasConfirmed = iv.status === "confirmed"
    const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 300) || null : null
    const { data: upd } = await supabaseAdmin
      .from("client_interviews")
      .update({
        status: "proposed",
        proposed_slots: v.slots,
        ...(body?.durationMin != null ? { duration_min: parseDuration(body.durationMin) } : {}),
        chosen_slot: null,
        confirmed_at: null,
        candidate_confirmed_at: null,
        reschedule_by: wasConfirmed ? "client" : iv.reschedule_by,
        reschedule_reason: wasConfirmed ? reason : iv.reschedule_reason,
        handled_at: null,
        handled_by: null,
        updated_at: now,
      })
      .eq("id", iv.id)
      .eq("status", iv.status)
      .select("id")
    if (!upd?.length) return NextResponse.json({ error: "This interview just changed. Refresh to see it." }, { status: 409 })
    // The booked time is off until GatiHire confirms a new one: pull the invite (re-confirming revives it, same link).
    if (wasConfirmed && iv.calendar_event_id) await flagInvites([iv.id], "cancel_pending", { onlyWithEvent: true }).catch(() => {})
    // Admin sends the new times to the candidate (and tells HR).
    await pingEvent([iv.id], "client_new_times").catch(() => {})
    const times = v.slots.map((s) => fmtIst(s.start)).join(" · ")
    await done(wasConfirmed ? "interview_reschedule" : "interview_new_times", { interviewId: iv.id, slots: v.slots, reason }, {
      subject: `${viewer.clientName} ${wasConfirmed ? "wants to reschedule" : "sent new times for"} ${name}'s ${round} interview`,
      lines: [`${viewer.name}: ${wasConfirmed ? "reschedule" : "new times for"} ${name} (${jobTitle}).`, `Times (IST): ${times}`, reason ? `Reason: “${reason}”` : ""].filter(Boolean),
      next: "Confirm one of these times with the candidate.",
    })
    return NextResponse.json({ ok: true })
  }

  if (action === "pick") {
    const start = String(body?.start || "")
    const offered: { start: string }[] = Array.isArray(iv.offered_slots) ? iv.offered_slots : []
    if (!offered.some((s) => s.start === start)) return NextResponse.json({ error: "Pick one of the times GatiHire offered." }, { status: 400 })
    if (Date.parse(start) < Date.now() + 60 * 60_000) return NextResponse.json({ error: "That time has passed. Ask GatiHire for new times." }, { status: 409 })
    const { data: upd } = await supabaseAdmin
      .from("client_interviews")
      .update({ status: "confirmed", chosen_slot: { start }, confirmed_at: now, feedback_due_at: new Date(Date.parse(start) + 24 * 3600_000).toISOString(), handled_at: null, updated_at: now })
      .eq("id", iv.id)
      .eq("status", iv.status)
      .select("id")
    if (!upd?.length) return NextResponse.json({ error: "This interview just changed. Refresh to see it." }, { status: 409 })
    // The candidate already agreed to the times GatiHire offered: book it on Google now.
    await flagInvites([iv.id], "restore_pending", { onlyWithEvent: false, event: "client_picked" }).catch(() => {})
    await done("interview_picked", { interviewId: iv.id, start }, {
      subject: `${viewer.clientName} picked ${fmtIst(start)} for ${name}'s ${round} interview`,
      lines: [`${viewer.name} chose ${fmtIst(start)} (IST) for ${name} (${jobTitle}).`],
      next: `Tell ${first} the interview is confirmed and send the details.`,
    })
    return NextResponse.json({ ok: true })
  }

  if (action === "feedback") {
    const outcome = String(body?.outcome || "")
    if (!OUTCOMES.some((o) => o.id === outcome)) return NextResponse.json({ error: "Choose how it went." }, { status: 400 })
    if (iv.status !== "confirmed") return NextResponse.json({ error: "Feedback is for a confirmed interview." }, { status: 409 })
    const note = typeof body?.note === "string" ? body.note.trim().slice(0, 500) || null : null
    const retry = outcome === "candidate_no_show" || outcome === "client_no_show" || outcome === "needs_reschedule"
    const { data: upd } = await supabaseAdmin
      .from("client_interviews")
      .update({
        outcome,
        outcome_note: note,
        outcome_at: now,
        status: retry ? "reschedule_requested" : "completed",
        reschedule_by: retry ? (outcome === "candidate_no_show" ? "candidate" : "client") : iv.reschedule_by,
        handled_at: null,
        updated_at: now,
      })
      .eq("id", iv.id)
      .eq("status", "confirmed")
      .select("id")
    if (!upd?.length) return NextResponse.json({ error: "This interview just changed. Refresh to see it." }, { status: 409 })
    const label = OUTCOMES.find((o) => o.id === outcome)!.label
    await done("interview_feedback", { interviewId: iv.id, outcome, note }, {
      subject: `${viewer.clientName}: ${name}'s ${round} interview: ${label}`,
      lines: [`${viewer.name} gave feedback on ${name} (${jobTitle}): ${label}.`, note ? `Note: “${note}”` : ""].filter(Boolean),
      next: outcome === "candidate_no_show" ? `Call ${first} about the missed interview.` : outcome === "client_no_show" ? `Apologise to ${first} and re-confirm a time.` : retry ? "Arrange another time." : undefined,
    })
    return NextResponse.json({ ok: true, retry })
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 })
}
