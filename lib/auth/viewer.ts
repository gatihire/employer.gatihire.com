import "server-only"
import { cookies } from "next/headers"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { cache } from "@/lib/redis"
import { SESSION_COOKIE, verifySession } from "./session"

export interface Viewer {
  contactId: string
  clientId: string
  clientName: string
  name: string
  email: string
}

/**
 * The signed-in client contact. The cookie is verified on every call; the
 * contact row is re-read at most every 30 s. The cache key includes the
 * session_version, and admin bumps that version whenever it revokes access or
 * switches portal access off — so sign-out still takes effect immediately.
 */
export async function getViewer(): Promise<Viewer | null> {
  const s = verifySession(cookies().get(SESSION_COOKIE)?.value)
  if (!s) return null
  const key = `emp:viewer:${s.c}:v${s.v}`
  const hit = await cache.get<Viewer | { revoked: true }>(key)
  if (hit) return "revoked" in hit ? null : hit
  const viewer = await loadViewer(s.c, s.v)
  await cache.set(key, viewer || { revoked: true }, 30)
  return viewer
}

async function loadViewer(contactId: string, version: number): Promise<Viewer | null> {
  const s = { c: contactId, v: version }
  const { data: c } = await supabaseAdmin
    .from("client_contacts")
    .select("id, client_id, name, email, portal_access, revoked_at, session_version, clients:client_id (name)")
    .eq("id", s.c)
    .maybeSingle()
  if (!c || c.revoked_at || !c.portal_access || c.session_version !== s.v) return null
  const client: any = Array.isArray((c as any).clients) ? (c as any).clients[0] : (c as any).clients
  return { contactId: c.id, clientId: c.client_id, clientName: client?.name || "Your company", name: c.name, email: c.email }
}

/** Other companies where this email is an active contact (for the switcher). */
export async function otherCompanies(viewer: Viewer): Promise<{ contactId: string; clientName: string }[]> {
  const { data } = await supabaseAdmin
    .from("client_contacts")
    .select("id, clients:client_id (name)")
    .ilike("email", viewer.email)
    .is("revoked_at", null)
    .eq("portal_access", true)
    .neq("id", viewer.contactId)
  return (data || []).map((c: any) => ({ contactId: c.id, clientName: (Array.isArray(c.clients) ? c.clients[0] : c.clients)?.name || "Company" }))
}
