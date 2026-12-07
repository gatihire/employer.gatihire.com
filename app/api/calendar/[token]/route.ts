import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { buildFeed, parseFeedToken } from "@/lib/calendarFeed"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const one = (v: any) => (Array.isArray(v) ? v[0] : v)
const BASE = (process.env.EMPLOYER_PORTAL_URL || "https://employer.gatihire.com").replace(/\/$/, "")

/** Subscribable calendar of the company's confirmed GatiHire interviews (no login: the link is the key). */
export async function GET(_req: NextRequest, { params }: { params: { token: string } }) {
  const t = parseFeedToken(params.token)
  if (!t) return new NextResponse("Not found", { status: 404 })
  const { data: c } = await supabaseAdmin.from("client_contacts").select("id, client_id, portal_access, revoked_at, session_version, clients:client_id (name)").eq("id", t.contactId).maybeSingle()
  if (!c || !c.portal_access || c.revoked_at || c.session_version !== t.version) return new NextResponse("This calendar link is no longer active.", { status: 410 })
  const from = new Date(Date.now() - 14 * 86400_000).toISOString()
  const { data } = await supabaseAdmin
    .from("client_interviews")
    .select("id, round, mode, chosen_slot, duration_min, location_or_link, meet_link, interviewer_name, shortlist_share_candidates:share_candidate_id (id, name, status, shortlist_shares:share_id (job_id, jobs:job_id (title)))")
    .eq("client_id", c.client_id)
    .eq("status", "confirmed")
    .gte("updated_at", new Date(Date.now() - 120 * 86400_000).toISOString())
    .limit(300)
  const events = ((data || []) as any[])
    .filter((r) => r.chosen_slot?.start && r.chosen_slot.start >= from)
    .map((r) => {
      const sc = one(r.shortlist_share_candidates), share = sc && one(sc.shortlist_shares), job = share && one(share.jobs)
      const title = String(job?.title || "Role").trim()
      return {
        uid: r.id, start: r.chosen_slot.start, durationMin: Number(r.duration_min || 45),
        title: `Interview: ${sc?.name || "Candidate"} (${title})`,
        description: [`${Number(r.round) >= 2 ? "Second" : "First"} interview with ${sc?.name || "the candidate"} for ${title}.`, r.interviewer_name ? `Interviewer: ${r.interviewer_name}` : "", r.meet_link ? `Join: ${r.meet_link}` : "", `Profile: ${BASE}/roles/${share?.job_id}?c=${sc?.id}`].filter(Boolean).join("\n"),
        location: r.meet_link || r.location_or_link || (r.mode === "phone" ? "Phone call" : null),
      }
    })
  const ics = buildFeed(`GatiHire interviews · ${one(c.clients)?.name || "Company"}`, events)
  return new NextResponse(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=600" } })
}
