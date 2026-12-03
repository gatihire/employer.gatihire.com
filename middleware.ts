import { NextResponse, type NextRequest } from "next/server"

/**
 * Cheap gate: no session cookie → /login. The cookie's signature and the
 * contact's access are verified on the server for every page and API call
 * (lib/auth/viewer.ts), so a forged cookie gets nowhere past this point.
 */
export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl
  if (pathname.startsWith("/login") || pathname.startsWith("/api/auth")) return NextResponse.next()
  if (req.cookies.get("gh_partner")?.value) return NextResponse.next()
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Sign in first." }, { status: 401 })
  const url = req.nextUrl.clone()
  url.pathname = "/login"
  url.search = pathname !== "/" ? `?next=${encodeURIComponent(pathname + search)}` : ""
  return NextResponse.redirect(url)
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico|webp)$).*)"] }
