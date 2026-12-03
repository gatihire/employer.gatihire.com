import "server-only"
import { cookies } from "next/headers"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { SESSION_COOKIE, verifySession } from "./session"

export interface Viewer {
  contactId: string
  clientId: string
  clientName: string
  name: string
  email: string
}

/** The signed-in client contact, re-validated against the database on every call. */
export async function getViewer(): Promise<Viewer | null> {
  const s = verifySession(cookies().get(SESSION_COOKIE)?.value)
  if (!s) return null
  const { data: c } = await supabaseAdmin
    .from("client_contacts")
    .select("id, client_id, name, email, portal_access, revoked_at, session_version, clients:client_id (name)")
    .eq("id", s.c)
    .maybeSingle()
  if (!c || c.revoked_at || !c.portal_access || c.session_version !== s.v) return null
  const client: any = Array.isArray((c as any).clients) ? (c as any).clients[0] : (c as any).clients
  return { contactId: c.id, clientId: c.client_id, clientName: client?.name || "Your company", name: c.name, email: c.email }
}
