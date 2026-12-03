import { NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { redis } from "@/lib/redis"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/** For uptime monitoring. Reports which dependencies work; never any data. */
export async function GET() {
  const checks: Record<string, string> = {}
  const t = Date.now()
  try {
    const { error } = await supabaseAdmin.from("client_contacts").select("id", { head: true, count: "exact" }).limit(1)
    checks.database = error ? "error" : "ok"
  } catch {
    checks.database = "error"
  }
  try {
    checks.redis = redis ? ((await redis.ping()) === "PONG" ? "ok" : "error") : "not_configured"
  } catch {
    checks.redis = "error"
  }
  checks.mail = process.env.SMTP_USER || process.env.POSTMARK_SERVER_TOKEN ? "configured" : "not_configured"
  checks.secret = process.env.PORTAL_SECRET ? "set" : process.env.NODE_ENV === "production" ? "missing" : "dev_fallback"
  const ok = checks.database === "ok" && checks.redis !== "error" && checks.mail === "configured" && checks.secret !== "missing"
  return NextResponse.json({ ok, checks, ms: Date.now() - t }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } })
}
