import "server-only"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { DEFAULT_STATE, type RoleState } from "@/lib/roleState"

/** All of a client's role states (missing table or row → active). */
export async function loadRoleStates(clientId: string): Promise<Map<string, RoleState>> {
  const out = new Map<string, RoleState>()
  const { data, error } = await supabaseAdmin.from("client_role_state").select("job_id, state, reason, headcount, hired, updated_at").eq("client_id", clientId)
  if (error) return out
  for (const r of (data || []) as any[]) out.set(r.job_id, { state: r.state, reason: r.reason, headcount: r.headcount, hired: r.hired, updatedAt: r.updated_at })
  return out
}

export async function roleStateFor(clientId: string, jobId: string): Promise<RoleState> {
  return (await loadRoleStates(clientId)).get(jobId) || DEFAULT_STATE
}
