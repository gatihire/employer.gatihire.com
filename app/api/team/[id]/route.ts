import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { requireViewer, noStore } from "@/lib/http"
import { logEvent, bumpVersion } from "@/lib/data"
import { notifyHr } from "@/lib/notify"
import { removeProblem } from "@/lib/team"

export const runtime = "nodejs"

/** Remove a colleague's access (soft): revoked + every session of theirs ends. */
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const v = await requireViewer(req)
  if (v instanceof NextResponse) return v
  const { data: rows } = await supabaseAdmin.from("client_contacts").select("id, name, email, session_version").eq("client_id", v.clientId).eq("portal_access", true).is("revoked_at", null)
  const target = (rows || []).find((r: any) => r.id === params.id) as any
  if (!target) return NextResponse.json({ error: "That person isn't on your team." }, { status: 404 })
  const problem = removeProblem({ selfId: v.contactId, targetId: target.id, activeCount: (rows || []).length })
  if (problem) return NextResponse.json({ error: problem }, { status: 400 })
  const now = new Date().toISOString()
  await supabaseAdmin.from("client_contacts").update({ revoked_at: now, session_version: (target.session_version || 1) + 1, updated_at: now }).eq("id", target.id).eq("client_id", v.clientId)
  await logEvent({ clientId: v.clientId, contactId: v.contactId, actorEmail: v.email, type: "team_member_removed", meta: { name: target.name, email: target.email } })
  await bumpVersion(v.clientId)
  await notifyHr({ job: null, subject: `${v.clientName}: ${v.name} removed ${target.name}`, lines: [`${v.name} removed ${target.name} <${target.email}> from the ${v.clientName} portal.`] }).catch(() => {})
  return NextResponse.json({ ok: true }, noStore)
}
