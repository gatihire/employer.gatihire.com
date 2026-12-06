import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer } from "@/lib/http"
import { getOwned, logEvent, bumpVersion } from "@/lib/data"

export const runtime = "nodejs"

const ALLOWED = new Set(["card_viewed", "transcript_opened", "phone_copied", "email_copied"])

export async function POST(req: NextRequest) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  const body: any = await req.json().catch(() => ({}))
  const type = String(body?.type || "")
  const id = typeof body?.shareCandidateId === "string" ? body.shareCandidateId : null
  if (!ALLOWED.has(type) || !id) return NextResponse.json({ error: "bad event" }, { status: 400 })
  const owned = await getOwned(viewer.clientId, id)
  if (!owned) return NextResponse.json({ error: "not found" }, { status: 404 })
  if (type === "card_viewed" && !owned.row.viewed_at) {
    await supabaseAdmin.from("shortlist_share_candidates").update({ viewed_at: new Date().toISOString() }).eq("id", id).is("viewed_at", null)
    await bumpVersion(viewer.clientId)
  }
  await logEvent({ clientId: viewer.clientId, contactId: viewer.contactId, actorEmail: viewer.email, type, shareCandidateId: id, shareId: owned.share?.id }).catch(() => {})
  return NextResponse.json({ ok: true })
}
