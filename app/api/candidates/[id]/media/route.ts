import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer, noStore } from "@/lib/http"
import { getOwned, logEvent } from "@/lib/data"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * 10-minute links to a shared candidate's call recording or résumé.
 * ?kind=recording|resume  &redirect=1 answers with a 302 (for <audio src>, <a href>).
 * Every open is logged (doc §7).
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  const kind = req.nextUrl.searchParams.get("kind")
  const redirect = req.nextUrl.searchParams.get("redirect") === "1"
  const owned = await getOwned(viewer.clientId, params.id)
  if (!owned) return NextResponse.json({ error: "This candidate isn't shared with you." }, { status: 404 })
  const { row, share } = owned
  const send = (url: string) => (redirect ? NextResponse.redirect(url, { status: 302, headers: noStore.headers }) : NextResponse.json({ url }, noStore))
  const log = (type: string) => logEvent({ clientId: viewer.clientId, contactId: viewer.contactId, actorEmail: viewer.email, type, shareCandidateId: row.id, shareId: share?.id }).catch(() => {})

  if (kind === "recording") {
    const { data: parts } = await supabaseAdmin.from("phone_screening_participants").select("id").eq("candidate_id", row.candidate_id).eq("job_id", share.job_id)
    const ids = (parts || []).map((p: any) => p.id)
    const { data: recs } = ids.length
      ? await supabaseAdmin.from("call_recordings").select("storage_path, archived_at").in("participant_id", ids).order("archived_at", { ascending: false }).limit(1)
      : { data: [] as any[] }
    const rec = recs?.[0]
    if (!rec) return NextResponse.json({ error: "The recording for this call isn't available." }, { status: 404 })
    const { data } = await supabaseAdmin.storage.from("call-recordings").createSignedUrl(rec.storage_path, 600)
    if (!data?.signedUrl) return NextResponse.json({ error: "Couldn't open the recording. Try again." }, { status: 500 })
    void log("recording_played")
    return send(data.signedUrl)
  }

  if (kind === "resume") {
    const { data: cand } = await supabaseAdmin.from("candidates").select("file_url").eq("id", row.candidate_id).maybeSingle()
    const fileUrl = String(cand?.file_url || "")
    if (!fileUrl) return NextResponse.json({ error: "No résumé file on record." }, { status: 404 })
    const m = fileUrl.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+?)(?:\?|$)/)
    let url = fileUrl
    if (m) {
      const { data } = await supabaseAdmin.storage.from(m[1]).createSignedUrl(decodeURIComponent(m[2]), 600)
      if (data?.signedUrl) url = data.signedUrl
    }
    void log("resume_opened")
    if (redirect) return send(url)
    const ext = (fileUrl.split("?")[0].match(/\.([a-z0-9]+)$/i)?.[1] || "").toLowerCase()
    return NextResponse.json({ url, ext }, noStore)
  }
  return NextResponse.json({ error: "kind must be recording or resume" }, { status: 400 })
}
