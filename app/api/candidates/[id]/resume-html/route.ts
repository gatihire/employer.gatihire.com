import { NextRequest, NextResponse } from "next/server"
import mammoth from "mammoth"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer, noStore } from "@/lib/http"
import { getOwned, logEvent } from "@/lib/data"
import { sanitizeResumeHtml } from "@/lib/sanitize"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/** A Word résumé as clean HTML for the in-portal viewer (PDFs are shown directly). */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  const owned = await getOwned(viewer.clientId, params.id)
  if (!owned) return NextResponse.json({ error: "This candidate isn't shared with you." }, { status: 404 })
  const { data: cand } = await supabaseAdmin.from("candidates").select("file_url").eq("id", owned.row.candidate_id).maybeSingle()
  const fileUrl = String(cand?.file_url || "")
  if (!/\.docx(\?|$)/i.test(fileUrl)) return NextResponse.json({ error: "Not a Word document." }, { status: 400 })
  const m = fileUrl.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+?)(?:\?|$)/)
  try {
    let buf: Buffer
    if (m) {
      const { data, error } = await supabaseAdmin.storage.from(m[1]).download(decodeURIComponent(m[2]))
      if (error || !data) throw new Error("download failed")
      buf = Buffer.from(await data.arrayBuffer())
    } else {
      const res = await fetch(fileUrl)
      if (!res.ok) throw new Error("download failed")
      buf = Buffer.from(await res.arrayBuffer())
    }
    if (buf.length > 8 * 1024 * 1024) throw new Error("too large")
    const { value } = await mammoth.convertToHtml({ buffer: buf })
    void logEvent({ clientId: viewer.clientId, contactId: viewer.contactId, actorEmail: viewer.email, type: "resume_opened", shareCandidateId: owned.row.id, shareId: owned.share?.id }).catch(() => {})
    return NextResponse.json({ html: sanitizeResumeHtml(value) }, noStore)
  } catch {
    return NextResponse.json({ error: "Preview isn't available for this file. Download it instead." }, { status: 422 })
  }
}
