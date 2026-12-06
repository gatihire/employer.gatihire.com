import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer } from "@/lib/http"
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session"

export const runtime = "nodejs"

/** End every session of this person (all devices) by bumping their session version. */
export async function POST(req: NextRequest) {
  const v = await requireViewer(req)
  if (v instanceof NextResponse) return v
  const { data } = await supabaseAdmin.from("client_contacts").select("session_version").eq("id", v.contactId).maybeSingle()
  await supabaseAdmin.from("client_contacts").update({ session_version: Number((data as any)?.session_version || 1) + 1, updated_at: new Date().toISOString() }).eq("id", v.contactId)
  const res = NextResponse.json({ ok: true })
  res.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 })
  res.headers.set("Cache-Control", "no-store")
  return res
}
