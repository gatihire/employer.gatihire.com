import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer, noStore } from "@/lib/http"
import { decisionRL } from "@/lib/rateLimit"
import { logEvent, bumpVersion } from "@/lib/data"
import { notifyHr } from "@/lib/notify"
import { draftJob, parseRoleRequest } from "@/lib/roleRequest"

export const runtime = "nodejs"

const ADMIN = (process.env.ADMIN_PORTAL_URL || "https://admin.gatihire.com").replace(/\/$/, "")

/** Client asks GatiHire to hire for a new role → draft job in admin + HR alert. */
export async function POST(req: NextRequest) {
  const v = await requireViewer(req)
  if (v instanceof NextResponse) return v
  const { success } = await decisionRL.limit(`role-request:${v.contactId}`)
  if (!success) return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 })
  const parsed = parseRoleRequest(await req.json().catch(() => ({})))
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const r = parsed.value

  const { data: job, error } = await supabaseAdmin.from("jobs").insert(draftJob(r, { id: v.clientId, name: v.clientName })).select("id").single()
  if (error || !job) return NextResponse.json({ error: "Couldn't send the request. Try again." }, { status: 500 })

  await logEvent({ clientId: v.clientId, contactId: v.contactId, actorEmail: v.email, type: "role_requested", meta: { jobId: job.id, title: r.title, city: r.city, openings: r.openings, urgent: r.urgent } })
  await bumpVersion(v.clientId)
  await notifyHr({
    job: null,
    subject: `${v.clientName} requested a new role: ${r.title} (${r.city})`,
    lines: [
      `${v.name} (${v.email}) asked GatiHire to hire ${r.openings > 1 ? `${r.openings} people` : "one person"} for ${r.title} in ${r.city}${r.urgent ? ", marked urgent" : ""}.`,
      [r.expMin != null || r.expMax != null ? `Experience: ${r.expMin ?? 0}–${r.expMax ?? "+"} yrs` : "", r.salaryMin || r.salaryMax ? `Salary: ₹${r.salaryMin ?? "?"}–${r.salaryMax ?? "?"} / month` : "", r.skills.length ? `Skills: ${r.skills.join(", ")}` : ""].filter(Boolean).join(" · "),
      r.about ? `Notes: “${r.about.slice(0, 400)}”` : "",
      `It's saved as a draft job (not public): ${ADMIN}/jobs/${job.id}`,
    ].filter(Boolean),
    next: "Complete the job description, assign a recruiter and publish it.",
  }).catch(() => {})
  return NextResponse.json({ ok: true, jobId: job.id }, noStore)
}
