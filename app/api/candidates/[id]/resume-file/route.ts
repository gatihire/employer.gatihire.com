import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer } from "@/lib/http"
import { getOwned } from "@/lib/data"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * The résumé PDF bytes, same-origin, for the in-portal viewer (pdf.js).
 * Ownership is checked; the storage URL is never exposed to the page.
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  const owned = await getOwned(viewer.clientId, params.id)
  if (!owned) return NextResponse.json({ error: "This candidate isn't shared with you." }, { status: 404 })
  const { data: cand } = await supabaseAdmin.from("candidates").select("file_url").eq("id", owned.row.candidate_id).maybeSingle()
  const fileUrl = String(cand?.file_url || "")
  if (!/\.pdf(\?|$)/i.test(fileUrl)) return NextResponse.json({ error: "Not a PDF." }, { status: 400 })
  const m = fileUrl.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\/(.+?)(?:\?|$)/)
  let body: ArrayBuffer | null = null
  if (m) {
    const { data } = await supabaseAdmin.storage.from(m[1]).download(decodeURIComponent(m[2]))
    body = data ? await data.arrayBuffer() : null
  } else {
    const r = await fetch(fileUrl)
    body = r.ok ? await r.arrayBuffer() : null
  }
  if (!body) return NextResponse.json({ error: "Couldn't load the résumé." }, { status: 502 })
  if (body.byteLength > 15 * 1024 * 1024) return NextResponse.json({ error: "The résumé is too large to preview." }, { status: 413 })
  return new NextResponse(body, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": "inline", "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" },
  })
}
