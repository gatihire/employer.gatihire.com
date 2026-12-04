import { NextResponse } from "next/server"
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session"

export const runtime = "nodejs"

/**
 * Clearing must repeat the cookie's attributes: browsers ignore a
 * `__Host-` cookie set without `Secure`, so a bare maxAge:0 left people
 * signed in on production.
 */
export async function POST() {
  const res = NextResponse.json({ ok: true })
  res.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 })
  res.headers.set("Cache-Control", "no-store")
  return res
}
