import "server-only"
import { emailShell, escapeHtml, sendMail } from "@/lib/mailer"
import { REJECT_REASONS, STAGE_LABEL, type Stage } from "@/lib/stages"

/** Tells the recruiter and account manager what the client did (doc step 6). */
export async function notifyHrOfMove(input: {
  job: { title?: string | null; recruiter_email?: string | null; account_manager_email?: string | null } | null
  clientName: string
  contactName: string
  candidates: { name: string }[]
  to: Stage
  reason?: string | null
  note?: string | null
  slots?: { start: string }[]
  interview?: { mode: string; location: string | null; interviewer: string | null; suggest: boolean; host?: "gatihire" | "own" } | null
}) {
  const to = [process.env.HR_INBOX, input.job?.recruiter_email, input.job?.account_manager_email, process.env.ADMIN_NOTIFY_EMAIL].filter(Boolean) as string[]
  if (!to.length) return
  const names = input.candidates.map((c) => c.name).join(", ")
  const verb = input.to === "rejected" ? "marked not a fit" : input.to === "on_hold" ? "put on hold" : input.to.startsWith("interview") ? `asked for a ${STAGE_LABEL[input.to].toLowerCase()} with` : `moved to ${STAGE_LABEL[input.to].toLowerCase()}:`
  const jobTitle = String(input.job?.title || "the role").trim()
  const reason = input.reason ? REJECT_REASONS.find((r) => r.id === input.reason)?.label : null
  const slots = (input.slots || []).map((s) => new Date(s.start).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }))
  const body = [
    `<p style="margin:0 0 10px"><strong>${escapeHtml(input.contactName)}</strong> (${escapeHtml(input.clientName)}) ${verb}: <strong>${escapeHtml(names)}</strong> — ${escapeHtml(jobTitle)}.</p>`,
    reason ? `<p style="margin:0 0 6px">Reason: ${escapeHtml(reason)}</p>` : "",
    input.note ? `<p style="margin:0 0 6px">Note: “${escapeHtml(input.note)}”</p>` : "",
    slots.length ? `<p style="margin:0 0 6px">Client's times (IST): ${escapeHtml(slots.join(" · "))}</p>` : "",
    input.interview ? `<p style="margin:0 0 6px">${escapeHtml([{ video: "Video call", phone: "Phone call", in_person: "In person" }[input.interview.mode] || input.interview.mode, input.interview.interviewer ? `with ${input.interview.interviewer}` : "", input.interview.mode === "video" && input.interview.host !== "own" ? "GatiHire sets up Google Meet" : input.interview.location || ""].filter(Boolean).join(" · "))}</p>` : "",
    input.to.startsWith("interview")
      ? `<p style="margin:12px 0 0"><strong>Next:</strong> ${input.interview?.suggest || !slots.length ? "check the candidate's availability and offer the client 2–3 times" : "confirm one of these times with the candidate"} — admin → Client updates.</p>`
      : "",
  ].join("")
  await sendMail({ to, subject: `${input.contactName} ${verb} ${names} — ${jobTitle}`, html: emailShell(body) })
}

/** A one-off message to the recruiter and account manager about a client action. */
export async function notifyHr(input: {
  job: { title?: string | null; recruiter_email?: string | null; account_manager_email?: string | null } | null
  subject: string
  lines: string[]
  next?: string
}) {
  const to = [process.env.HR_INBOX, input.job?.recruiter_email, input.job?.account_manager_email, process.env.ADMIN_NOTIFY_EMAIL].filter(Boolean) as string[]
  if (!to.length) return
  const body =
    input.lines.map((l) => `<p style="margin:0 0 8px">${escapeHtml(l)}</p>`).join("") +
    (input.next ? `<p style="margin:12px 0 0"><strong>Next:</strong> ${escapeHtml(input.next)}</p>` : "") +
    `<p style="margin:14px 0 0;color:#78716c;font-size:12.5px">Open admin → Client updates to act on it.</p>`
  await sendMail({ to, subject: input.subject, html: emailShell(body) })
}
