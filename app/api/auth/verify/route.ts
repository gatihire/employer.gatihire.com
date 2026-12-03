import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { contactsForEmail, isEmail, normaliseEmail, verifyCode } from "@/lib/auth/codes"
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session"
import { codeVerifyByIpRL } from "@/lib/rateLimit"
import { ipOf } from "@/lib/http"

export const runtime = "nodejs"

const MESSAGES = {
  invalid: "That code isn't right. Check the email and try again.",
  expired: "That code has expired. Ask for a new one.",
  too_many: "Too many wrong tries. Ask for a new code.",
}

export async function POST(req: NextRequest) {
  const { success } = await codeVerifyByIpRL.limit(ipOf(req))
  if (!success) return NextResponse.json({ error: "Too many attempts. Wait 15 minutes." }, { status: 429 })
  const body: any = await req.json().catch(() => ({}))
  const email = normaliseEmail(body?.email)
  const code = String(body?.code || "").replace(/\D/g, "")
  if (!isEmail(email) || code.length !== 6) return NextResponse.json({ error: "Enter the 6-digit code from the email." }, { status: 400 })

  const contacts = await contactsForEmail(email)
  const contact = contacts[0]
  if (!contact) return NextResponse.json({ error: MESSAGES.expired }, { status: 400 })

  const result = await verifyCode(contact.id, code)
  if (!result.ok) return NextResponse.json({ error: MESSAGES[result.reason], reason: result.reason }, { status: 400 })

  await supabaseAdmin.from("client_contacts").update({ last_login_at: new Date().toISOString() }).eq("id", contact.id)
  await supabaseAdmin.from("client_events").insert({ client_id: contact.client_id, contact_id: contact.id, actor_email: contact.email, type: "signed_in", meta: { ip: ipOf(req) } })

  const res = NextResponse.json({ ok: true })
  res.cookies.set(SESSION_COOKIE, signSession(contact.id, contact.session_version), sessionCookieOptions)
  return res
}
