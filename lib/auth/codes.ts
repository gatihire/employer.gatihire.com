/**
 * Six-digit email sign-in codes. Only a salted hash is stored; a code lives
 * 10 minutes, allows 5 attempts, and is single-use. Requesting a new code
 * retires older unused ones.
 */
import crypto from "crypto"
import { supabaseAdmin } from "@/lib/supabaseAdmin"

export const CODE_TTL_MS = 10 * 60 * 1000
export const MAX_ATTEMPTS = 5

export function generateCode(): string {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0")
}

export function hashCode(contactId: string, code: string): string {
  if (process.env.NODE_ENV === "production" && !process.env.PORTAL_SECRET) throw new Error("PORTAL_SECRET must be set in production")
  const s = process.env.PORTAL_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || ""
  return crypto.createHmac("sha256", `gh-partners-v1:code:${s}`).update(`${contactId}:${code}`).digest("hex")
}

export function normaliseEmail(e: unknown): string {
  return String(e || "").trim().toLowerCase()
}

export function isEmail(e: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 254
}

/** Active, portal-enabled contacts for an email (one person may serve two clients). */
export async function contactsForEmail(email: string) {
  const { data, error } = await supabaseAdmin
    .from("client_contacts")
    .select("id, client_id, name, email, session_version, clients:client_id (name)")
    .ilike("email", email)
    .is("revoked_at", null)
    .eq("portal_access", true)
  if (error) throw new Error(error.message)
  return data || []
}

export async function issueCode(contactId: string, ip: string, code = generateCode()): Promise<string> {
  const now = new Date()
  await supabaseAdmin
    .from("client_login_codes")
    .update({ consumed_at: now.toISOString() })
    .eq("contact_id", contactId)
    .is("consumed_at", null)
  const { error } = await supabaseAdmin.from("client_login_codes").insert({
    contact_id: contactId,
    code_hash: hashCode(contactId, code),
    expires_at: new Date(now.getTime() + CODE_TTL_MS).toISOString(),
    ip,
  })
  if (error) throw new Error(error.message)
  return code
}

export type VerifyResult = { ok: true } | { ok: false; reason: "invalid" | "expired" | "too_many" }

/** Checks the newest unused code for this contact. */
export async function verifyCode(contactId: string, code: string): Promise<VerifyResult> {
  const { data: row } = await supabaseAdmin
    .from("client_login_codes")
    .select("id, code_hash, expires_at, attempts")
    .eq("contact_id", contactId)
    .is("consumed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()
  if (!row) return { ok: false, reason: "expired" }
  if (new Date(row.expires_at).getTime() < Date.now()) return { ok: false, reason: "expired" }
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, reason: "too_many" }

  const expected = Buffer.from(row.code_hash)
  const given = Buffer.from(hashCode(contactId, String(code).replace(/\D/g, "")))
  const match = expected.length === given.length && crypto.timingSafeEqual(expected, given)
  if (!match) {
    await supabaseAdmin.from("client_login_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id)
    return { ok: false, reason: row.attempts + 1 >= MAX_ATTEMPTS ? "too_many" : "invalid" }
  }
  // Single use: only the request that flips consumed_at wins.
  const { data: consumed } = await supabaseAdmin
    .from("client_login_codes")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", row.id)
    .is("consumed_at", null)
    .select("id")
    .maybeSingle()
  return consumed ? { ok: true } : { ok: false, reason: "expired" }
}
