import { NextRequest, NextResponse } from "next/server"
import { requireViewer } from "@/lib/http"
import { undoMove } from "@/lib/data"

export const runtime = "nodejs"

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  const r = await undoMove(viewer, params.id)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.code })
  return NextResponse.json(r)
}
