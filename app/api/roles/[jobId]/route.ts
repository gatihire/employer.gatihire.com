import { NextRequest, NextResponse } from "next/server"
import { requireViewer, noStore } from "@/lib/http"
import { getBoard } from "@/lib/data"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(req: NextRequest, { params }: { params: { jobId: string } }) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  try {
    const board = await getBoard(viewer.clientId, params.jobId, viewer.contactId)
    if (!board) return NextResponse.json({ error: "This role isn't shared with you." }, { status: 404 })
    return NextResponse.json({ board }, noStore)
  } catch {
    return NextResponse.json({ error: "Couldn't load this role. Try again." }, { status: 500 })
  }
}
