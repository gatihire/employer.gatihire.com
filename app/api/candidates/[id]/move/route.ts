import { NextRequest, NextResponse } from "next/server"
import { requireViewer } from "@/lib/http"
import { getOwned, moveCandidate } from "@/lib/data"
import { parseMove } from "@/lib/moveRequest"
import { decisionRL } from "@/lib/rateLimit"
import { notifyHrOfMove } from "@/lib/notify"

export const runtime = "nodejs"

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  if (!(await decisionRL.limit(viewer.contactId)).success) return NextResponse.json({ error: "Too many changes in a minute. Wait a moment." }, { status: 429 })
  const parsed = parseMove(await req.json().catch(() => ({})))
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const result = await moveCandidate(viewer, params.id, { ...parsed, interview: parsed.interview }, parsed.expected)
  if (!result.ok) return NextResponse.json({ error: result.error, status: result.status }, { status: result.code })

  const owned = await getOwned(viewer.clientId, params.id)
  void notifyHrOfMove({
    job: owned?.job ?? null,
    clientName: viewer.clientName,
    contactName: viewer.name,
    candidates: [{ name: owned?.row?.name || "Candidate" }],
    to: parsed.to,
    reason: parsed.reason,
    note: parsed.note,
    slots: parsed.slots,
    interview: parsed.interview,
  }).catch(() => {})
  return NextResponse.json(result)
}
