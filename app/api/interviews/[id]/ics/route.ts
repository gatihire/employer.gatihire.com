import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer } from "@/lib/http"
import { getOwned } from "@/lib/data"
import { buildIcs } from "@/lib/interview"

export const runtime = "nodejs"

/** "Add to calendar" for a confirmed interview (client's own only). */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const viewer = await requireViewer(req)
  if (viewer instanceof NextResponse) return viewer
  const { data: iv } = await supabaseAdmin.from("client_interviews").select("id, share_candidate_id, round, mode, chosen_slot, location_or_link, interviewer_name, duration_min, status").eq("id", params.id).maybeSingle()
  if (!iv || iv.status !== "confirmed" || !iv.chosen_slot?.start) return NextResponse.json({ error: "This interview isn't confirmed." }, { status: 404 })
  const owned = await getOwned(viewer.clientId, iv.share_candidate_id)
  if (!owned) return NextResponse.json({ error: "Not found." }, { status: 404 })
  const name = owned.row.name || "Candidate"
  const job = String((owned as any).job?.title || "Role").trim()
  const ics = buildIcs({
    uid: iv.id,
    start: iv.chosen_slot.start,
    durationMin: iv.duration_min || 45,
    title: `Interview: ${name} (${job})`,
    description: [`${Number(iv.round) >= 2 ? "Second" : "First"} interview with ${name} for ${job}.`, iv.interviewer_name ? `Interviewer: ${iv.interviewer_name}` : "", `Profile: ${process.env.NEXT_PUBLIC_SITE_URL || ""}/roles/${(owned as any).share?.job_id}?c=${owned.row.id}`].filter(Boolean).join("\n"),
    location: iv.location_or_link || (iv.mode === "phone" ? "Phone call" : null),
    organizerEmail: (process.env.PORTAL_EMAIL_FROM || "recruiting@truckinzy.com").replace(/.*</, "").replace(/>.*/, ""),
  })
  return new NextResponse(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="interview-${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.ics"`, "Cache-Control": "no-store" } })
}
