/**
 * Signed, httpOnly session cookie: { contact id, session version, expiry }.
 * Every request re-reads the contact (lib/auth/viewer.ts), so revoking access
 * or bumping session_version signs the contact out everywhere immediately.
 */
import crypto from "crypto"

export const SESSION_COOKIE = "gh_partner"
export const SESSION_DAYS = 30

function key(): Buffer {
  const s = process.env.PORTAL_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || ""
  if (!s) throw new Error("PORTAL_SECRET is not set")
  return crypto.createHash("sha256").update(`gh-partners-v1:session:${s}`).digest()
}

export interface SessionPayload {
  c: string // client_contacts.id
  v: number // session_version at sign-in
  x: number // expiry, epoch seconds
}

export function signSession(contactId: string, version: number, days = SESSION_DAYS): string {
  const p: SessionPayload = { c: contactId, v: version, x: Math.floor(Date.now() / 1000) + days * 86400 }
  const body = Buffer.from(JSON.stringify(p)).toString("base64url")
  const sig = crypto.createHmac("sha256", key()).update(body).digest("base64url")
  return `${body}.${sig}`
}

export function verifySession(value: string | undefined | null): SessionPayload | null {
  if (!value) return null
  const [body, sig] = value.split(".")
  if (!body || !sig) return null
  const expected = crypto.createHmac("sha256", key()).update(body).digest("base64url")
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload
    if (!p?.c || typeof p.v !== "number" || !p.x || p.x < Math.floor(Date.now() / 1000)) return null
    return p
  } catch {
    return null
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_DAYS * 86400,
}
