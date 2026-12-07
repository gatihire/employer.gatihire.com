import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer, noStore } from "@/lib/http"
import { getOwned, logEvent } from "@/lib/data"
import { decisionRL } from "@/lib/rateLimit"

export const runtime = "nodejs"

/** The client team's notes and interview scorecards on one candidate. */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const v = await requireViewer(req)
  if (v instanceof NextResponse) return v
  if (!(await getOwned(v.clientId, params.id))) return NextResponse.json({ error: "Not found." }, { status: 404 })
  const { data, error } = await supabaseAdmin.from("candidate_notes").select("id, kind, body, rating, interview_id, author_name, contact_id, created_at").eq("client_id", v.clientId).eq("share_candidate_id", params.id).order("created_at", { ascending: false }).limit(100)
  if (error) return NextResponse.json({ notes: [] }, noStore)
  return NextResponse.json({ notes: (data || []).map((n: any) => ({ ...n, mine: n.contact_id === v.contactId })) }, noStore)
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const v = await requireViewer(req)
  if (v instanceof NextResponse) return v
  if (!(await decisionRL.limit(`note:${v.contactId}`)).success) return NextResponse.json({ error: "Too many notes in a minute." }, { status: 429 })
  const owned = await getOwned(v.clientId, params.id)
  if (!owned) return NextResponse.json({ error: "Not found." }, { status: 404 })
  const b: any = await req.json().catch(() => ({}))
  const kind = b?.kind === "scorecard" ? "scorecard" : "note"
  const body = String(b?.body || "").trim().slice(0, 2000) || null
  const rating = b?.rating == null || b?.rating === "" ? null : Math.round(Number(b.rating))
  if (rating != null && !(rating >= 1 && rating <= 5)) return NextResponse.json({ error: "Rating is 1 to 5." }, { status: 400 })
  if (kind === "note" && !body) return NextResponse.json({ error: "Write a note first." }, { status: 400 })
  if (kind === "scorecard" && !rating && !body) return NextResponse.json({ error: "Add a rating or a comment." }, { status: 400 })
  const interviewId = typeof b?.interviewId === "string" && /^[0-9a-f-]{36}$/i.test(b.interviewId) ? b.interviewId : null
  const { data, error } = await supabaseAdmin.from("candidate_notes").insert({ client_id: v.clientId, share_candidate_id: params.id, contact_id: v.contactId, author_name: v.name, kind, body, rating, interview_id: interviewId }).select("id, kind, body, rating, interview_id, author_name, created_at").single()
  if (error || !data) return NextResponse.json({ error: "Couldn't save. Try again." }, { status: 500 })
  await logEvent({ clientId: v.clientId, contactId: v.contactId, actorEmail: v.email, type: kind === "scorecard" ? "scorecard_added" : "note_added", shareCandidateId: params.id, meta: { rating, body: body?.slice(0, 200) || null, interviewId } }).catch(() => {})
  return NextResponse.json({ note: { ...data, mine: true } }, noStore)
}
