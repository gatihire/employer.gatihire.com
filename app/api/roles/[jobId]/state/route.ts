import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer, noStore } from "@/lib/http"
import { logEvent, bumpVersion } from "@/lib/data"
import { notifyHr } from "@/lib/notify"
import { parseRoleState, stateLabel } from "@/lib/roleState"

export const runtime = "nodejs"

/** Client sets a role to active / paused / filled and its headcount. HR is told; the job isn't changed. */
export async function POST(req: NextRequest, { params }: { params: { jobId: string } }) {
  const v = await requireViewer(req)
  if (v instanceof NextResponse) return v
  const parsed = parseRoleState(await req.json().catch(() => ({})))
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  // Only roles this client has (shared with them, or requested by them).
  const { data: job } = await supabaseAdmin.from("jobs").select("id, title, client_id, recruiter_email, account_manager_email").eq("id", params.jobId).maybeSingle()
  const { count } = await supabaseAdmin.from("shortlist_shares").select("id", { count: "exact", head: true }).eq("client_id", v.clientId).eq("job_id", params.jobId)
  if (!job || (job.client_id !== v.clientId && !count)) return NextResponse.json({ error: "That role isn't shared with you." }, { status: 404 })

  const now = new Date().toISOString()
  const row = { client_id: v.clientId, job_id: params.jobId, ...parsed.value, updated_by: v.contactId, updated_at: now }
  const { error } = await supabaseAdmin.from("client_role_state").upsert(row, { onConflict: "client_id,job_id" })
  if (error) return NextResponse.json({ error: "Couldn't save. Try again." }, { status: 500 })
  const label = stateLabel({ ...parsed.value, updatedAt: now })
  await logEvent({ clientId: v.clientId, contactId: v.contactId, actorEmail: v.email, type: "role_state_changed", meta: { jobId: params.jobId, title: job.title, ...parsed.value, label } })
  await bumpVersion(v.clientId)
  if (parsed.value.state !== "active" || parsed.value.headcount) {
    await notifyHr({
      job,
      subject: `${v.clientName}: ${String(job.title).trim()} is now ${label.toLowerCase()}`,
      lines: [`${v.name} set ${String(job.title).trim()} to “${label}”.`, parsed.value.state === "filled" ? "Close the job or ask if they need more people." : parsed.value.state === "paused" ? "Pause sourcing and outreach for this client's role." : `Headcount is now ${parsed.value.headcount}.`],
    }).catch(() => {})
  }
  return NextResponse.json({ ok: true, label }, noStore)
}
