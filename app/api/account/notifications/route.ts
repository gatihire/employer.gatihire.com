import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer, noStore } from "@/lib/http"

export const runtime = "nodejs"

const KEYS = ["new_candidates", "reminders"] as const

/** Which optional emails this contact gets (interview emails always go). */
export async function POST(req: NextRequest) {
  const v = await requireViewer(req)
  if (v instanceof NextResponse) return v
  const b: any = await req.json().catch(() => ({}))
  const { data: cur } = await supabaseAdmin.from("client_contacts").select("notify_prefs").eq("id", v.contactId).maybeSingle()
  const prefs: Record<string, boolean> = { ...((cur as any)?.notify_prefs || {}) }
  for (const k of KEYS) if (typeof b?.[k] === "boolean") prefs[k] = b[k]
  const { error } = await supabaseAdmin.from("client_contacts").update({ notify_prefs: prefs }).eq("id", v.contactId)
  if (error) return NextResponse.json({ error: "Couldn't save. Try again." }, { status: 500 })
  return NextResponse.json({ ok: true, prefs }, noStore)
}
