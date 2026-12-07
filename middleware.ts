import { NextResponse, type NextRequest } from "next/server"

/**
 * Cheap gate: no session cookie → /login. The cookie's signature and the
 * contact's access are verified on the server for every page and API call
 * (lib/auth/viewer.ts), so a forged cookie gets nowhere past this point.
 */
const COOKIES = ["__Host-gh_partner", "gh_partner"]

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl
  // Writes only from our own pages: a cross-site POST is refused outright.
  if (req.method !== "GET" && req.method !== "HEAD" && pathname.startsWith("/api/")) {
    const origin = req.headers.get("origin")
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host")
    if (!origin || !host || new URL(origin).host !== host) {
      return NextResponse.json({ error: "Request blocked." }, { status: 403 })
    }
  }
  // /api/calendar/<token>: subscribed calendar apps can't sign in; the signed token is the key.
  if (pathname.startsWith("/login") || pathname.startsWith("/api/auth") || pathname === "/api/health" || pathname.startsWith("/api/calendar/")) return NextResponse.next()
  if (COOKIES.some((n) => req.cookies.get(n)?.value)) return NextResponse.next()
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Sign in first." }, { status: 401 })
  const url = req.nextUrl.clone()
  url.pathname = "/login"
  url.search = pathname !== "/" ? `?next=${encodeURIComponent(pathname + search)}` : ""
  return NextResponse.redirect(url)
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico|webp)$).*)"] }
