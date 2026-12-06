import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer, noStore } from "@/lib/http"
import { decisionRL } from "@/lib/rateLimit"
import { logEvent, bumpVersion } from "@/lib/data"
import { sendMail } from "@/lib/mailer"
import { notifyHr } from "@/lib/notify"
import { b, esc, layout, p } from "@/lib/email-kit"
import { cleanName, inviteMode, isEmail } from "@/lib/team"

export const runtime = "nodejs"

const BASE = (process.env.EMPLOYER_PORTAL_URL || "https://employer.gatihire.com").replace(/\/$/, "")

/** Invite a colleague: same company domain → access now; otherwise a request to GatiHire. */
export async function POST(req: NextRequest) {
  const v = await requireViewer(req)
  if (v instanceof NextResponse) return v
  const { success } = await decisionRL.limit(`team:${v.contactId}`)
  if (!success) return NextResponse.json({ error: "Too many invites. Try again in a minute." }, { status: 429 })
  const body: any = await req.json().catch(() => ({}))
  const name = cleanName(body?.name)
  const email = String(body?.email || "").trim().toLowerCase()
  const designation = cleanName(body?.designation) || null
  if (!name) return NextResponse.json({ error: "Enter their name." }, { status: 400 })
  if (!isEmail(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 })

  const { data: existing } = await supabaseAdmin.from("client_contacts").select("id, portal_access, revoked_at").eq("client_id", v.clientId).ilike("email", email).maybeSingle()
  if (existing && existing.portal_access && !existing.revoked_at) return NextResponse.json({ error: "They already have access." }, { status: 409 })

  const mode = inviteMode(v.email, email)
  if (mode === "request") {
    await logEvent({ clientId: v.clientId, contactId: v.contactId, actorEmail: v.email, type: "team_invite_requested", meta: { name, email, designation } })
    await notifyHr({
      job: null,
      subject: `${v.clientName}: ${v.name} asked to add ${name}`,
      lines: [`${v.name} (${v.email}) asked to give ${name} <${email}>${designation ? `, ${designation},` : ""} access to the ${v.clientName} portal.`, "It's not on their company email domain, so it needs your OK."],
      next: "Check with the client, then add the contact in admin → Clients.",
    }).catch(() => {})
    return NextResponse.json({ ok: true, mode }, noStore)
  }

  const now = new Date().toISOString()
  if (existing) {
    await supabaseAdmin.from("client_contacts").update({ name, designation, portal_access: true, revoked_at: null, updated_at: now }).eq("id", existing.id)
  } else {
    const { error } = await supabaseAdmin.from("client_contacts").insert({ client_id: v.clientId, name, email, designation, portal_access: true })
    if (error) return NextResponse.json({ error: "Couldn't add them. Try again." }, { status: 500 })
  }
  await logEvent({ clientId: v.clientId, contactId: v.contactId, actorEmail: v.email, type: "team_member_added", meta: { name, email, designation } })
  await bumpVersion(v.clientId)

  const link = `${BASE}/login?email=${encodeURIComponent(email)}`
  const html = layout({
    title: `You've been added to ${v.clientName} on GatiHire`,
    greeting: name.split(" ")[0],
    body: p(`${b(v.name)} added you to the ${esc(v.clientName)} hiring workspace.`) + p("Review shortlisted candidates, book interviews and share feedback with your team.", { muted: true }),
    cta: { href: link, label: "Sign in" },
    footer: "You'll get a one-time code by email each time you sign in.",
  })
  let emailed = true
  try { await sendMail({ to: email, subject: `${v.name} added you to ${v.clientName} on GatiHire`, html }) } catch { emailed = false }
  await notifyHr({ job: null, subject: `${v.clientName}: ${v.name} added ${name}`, lines: [`${v.name} gave ${name} <${email}> access to the ${v.clientName} portal (same company domain).`] }).catch(() => {})
  return NextResponse.json({ ok: true, mode, emailed }, noStore)
}
