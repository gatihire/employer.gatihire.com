import "server-only"
import { sendMail } from "@/lib/mailer"
import { esc, layout, p } from "@/lib/email-kit"

const ADMIN = (process.env.ADMIN_PORTAL_URL || "https://admin.gatihire.com").replace(/\/$/, "")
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
  const mode = input.interview ? [{ video: "Video call", phone: "Phone call", in_person: "In person" }[input.interview.mode] || input.interview.mode, input.interview.interviewer ? `with ${input.interview.interviewer}` : "", input.interview.mode === "video" && input.interview.host !== "own" ? "GatiHire Google Meet" : input.interview.location || ""].filter(Boolean).join(" · ") : null
  const rows: [string, string | null][] = [
    ["Client", `${input.contactName} (${input.clientName})`],
    ["Candidate", names],
    ["Role", jobTitle],
    ["Reason", reason || null],
    ["Note", input.note || null],
    ["Times", slots.length ? `${slots.join(" · ")} IST` : null],
    ["Format", mode],
  ]
  const html = layout({
    eyebrow: { text: "FYI", tone: "info" },
    title: `${input.contactName} ${verb} ${names}`,
    body: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px">${rows.filter(([, v]) => v).map(([k, v]) => `<tr><td style="padding:6px 0;font-size:13px;color:#6B7280;width:90px;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;font-size:15px;color:#111827">${esc(v)}</td></tr>`).join("")}</table>`,
    cta: { href: `${ADMIN}/client-updates`, label: "Open in admin" },
    footer: "Sent to the GatiHire HR team.",
  })
  await sendMail({ to, subject: `[GatiHire] ${input.contactName} ${verb} ${names} · ${jobTitle}`, html })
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
  const html = layout({
    eyebrow: { text: "FYI", tone: "info" },
    title: input.subject,
    body: input.lines.map((l) => p(esc(l))).join("") + (input.next ? p(`<strong>Next:</strong> ${esc(input.next)}`) : ""),
    cta: { href: `${ADMIN}/client-updates`, label: "Open in admin" },
    footer: "Sent to the GatiHire HR team.",
  })
  await sendMail({ to, subject: `[GatiHire] ${input.subject}`, html })
}
