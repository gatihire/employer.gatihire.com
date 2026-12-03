import { NextRequest, NextResponse } from "next/server"
import { requireViewer } from "@/lib/http"
import { getCandidateCard } from "@/lib/data"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/** The full candidate card for the profile panel (prefetched on hover/focus). */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  const card = await getCandidateCard(viewer.clientId, params.id)
  if (!card) return NextResponse.json({ error: "This candidate isn't shared with you." }, { status: 404 })
  // Private, but cacheable by this browser for a minute: reopening is instant.
  return NextResponse.json({ card }, { headers: { "Cache-Control": "private, max-age=60" } })
}
