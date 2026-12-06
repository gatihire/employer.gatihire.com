import { NextRequest, NextResponse } from "next/server"
import { requireViewer } from "@/lib/http"
import { getOwned, moveCandidate } from "@/lib/data"
import { parseMove } from "@/lib/moveRequest"
import { decisionRL } from "@/lib/rateLimit"
import { notifyHrOfMove } from "@/lib/notify"
import { pingEvent } from "@/lib/adminSync"

export const runtime = "nodejs"

/** Move several candidates at once (doc step 5). Each one is checked on its own. */
export async function POST(req: NextRequest) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  if (!(await decisionRL.limit(viewer.contactId)).success) return NextResponse.json({ error: "Too many changes in a minute. Wait a moment." }, { status: 429 })
  const body: any = await req.json().catch(() => ({}))
  const ids: string[] = Array.isArray(body?.ids) ? body.ids.map(String).slice(0, 50) : []
  if (!ids.length) return NextResponse.json({ error: "Select at least one candidate." }, { status: 400 })
  const parsed = parseMove(body)
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const results: Record<string, any> = {}
  const moved: { name: string }[] = []
  let job: any = null
  for (const id of ids) {
    const r = await moveCandidate(viewer, id, { ...parsed, slots: [] })
    results[id] = r
    if (r.ok) {
      if (r.interviewId) await pingEvent([r.interviewId], "requested").catch(() => {})
      const owned = await getOwned(viewer.clientId, id)
      job = job || owned?.job
      moved.push({ name: owned?.row?.name || "Candidate" })
    }
  }
  if (moved.length && parsed.to !== "interview_r1" && parsed.to !== "interview_r2") {
    void notifyHrOfMove({ job, clientName: viewer.clientName, contactName: viewer.name, candidates: moved, to: parsed.to, reason: parsed.reason, note: parsed.note }).catch(() => {})
  }
  return NextResponse.json({ results, moved: moved.length, failed: ids.length - moved.length })
}
