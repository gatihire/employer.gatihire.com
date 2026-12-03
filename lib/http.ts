import "server-only"
import { NextRequest, NextResponse } from "next/server"
import { getViewer, type Viewer } from "@/lib/auth/viewer"
import { apiRL } from "@/lib/rateLimit"

export function ipOf(req: NextRequest) {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown"
}

export const noStore = { headers: { "Cache-Control": "private, no-store" } }

export async function requireViewer(req: NextRequest): Promise<Viewer | NextResponse> {
  const viewer = await getViewer()
  if (!viewer) return NextResponse.json({ error: "Your session has ended. Sign in again." }, { status: 401 })
  const { success } = await apiRL.limit(viewer.contactId)
  if (!success) return NextResponse.json({ error: "Too many requests. Wait a minute and try again." }, { status: 429 })
  return viewer
}
