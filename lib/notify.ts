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
}) {
  const to = [input.job?.recruiter_email, input.job?.account_manager_email, process.env.ADMIN_NOTIFY_EMAIL].filter(Boolean) as string[]
  if (!to.length) return
  const names = input.candidates.map((c) => c.name).join(", ")
  const verb = input.to === "rejected" ? "rejected" : input.to === "on_hold" ? "put on hold" : `moved to ${STAGE_LABEL[input.to]}`
  const jobTitle = String(input.job?.title || "the role").trim()
  const reason = input.reason ? REJECT_REASONS.find((r) => r.id === input.reason)?.label : null
  const slots = (input.slots || []).map((s) => new Date(s.start).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }))
  const body = [
    `<p style="margin:0 0 10px"><strong>${escapeHtml(input.contactName)}</strong> (${escapeHtml(input.clientName)}) ${verb}: <strong>${escapeHtml(names)}</strong> — ${escapeHtml(jobTitle)}.</p>`,
    reason ? `<p style="margin:0 0 6px">Reason: ${escapeHtml(reason)}</p>` : "",
    input.note ? `<p style="margin:0 0 6px">Note: “${escapeHtml(input.note)}”</p>` : "",
    slots.length ? `<p style="margin:0 0 6px">Preferred interview times (IST): ${escapeHtml(slots.join(" · "))}</p>` : "",
    input.to.startsWith("interview") ? `<p style="margin:12px 0 0"><strong>Next:</strong> schedule the interview with the candidate.</p>` : "",
  ].join("")
  await sendMail({ to, subject: `${input.contactName} ${verb} ${names} — ${jobTitle}`, html: emailShell(body) })
}
