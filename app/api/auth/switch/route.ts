import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { getViewer } from "@/lib/auth/viewer"
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session"

export const runtime = "nodejs"

/** Switch to another company where the same email is an active contact. */
export async function POST(req: NextRequest) {
  const viewer = await getViewer()
  if (!viewer) return NextResponse.json({ error: "Sign in first." }, { status: 401 })
  const body: any = await req.json().catch(() => ({}))
  const { data: target } = await supabaseAdmin
    .from("client_contacts")
    .select("id, email, client_id, session_version, portal_access, revoked_at")
    .eq("id", String(body?.contactId || ""))
    .maybeSingle()
  if (!target || target.revoked_at || !target.portal_access || target.email.toLowerCase() !== viewer.email.toLowerCase()) {
    return NextResponse.json({ error: "You don't have access to that company." }, { status: 403 })
  }
  await supabaseAdmin.from("client_contacts").update({ last_login_at: new Date().toISOString() }).eq("id", target.id)
  await supabaseAdmin.from("client_events").insert({ client_id: target.client_id, contact_id: target.id, actor_email: target.email, type: "switched_company" })
  const res = NextResponse.json({ ok: true })
  res.cookies.set(SESSION_COOKIE, signSession(target.id, target.session_version), sessionCookieOptions)
  return res
}
