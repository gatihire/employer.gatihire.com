/**
 * The only database client in this app. Server-side only — the browser never
 * talks to Supabase. Every query must be scoped to the signed-in contact's
 * client_id by the caller (lib/data.ts).
 */
import "server-only"
import { createClient } from "@supabase/supabase-js"

export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)
