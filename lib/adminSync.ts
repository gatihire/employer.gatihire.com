import "server-only"
import { supabaseAdmin } from "@/lib/supabaseAdmin"

/**
 * Calendar invites (Google Meet) are owned by admin.gatihire.com; this app
 * has no Google credentials. When a client action changes a booked
 * interview we flag the row and ping admin to update Google now. If the
 * ping fails, admin's sweep (Client updates page, daily cron) catches it.
 */
export type InviteFlag = "cancel_pending" | "restore_pending"

/** Flag only rows that GatiHire already sent (or will send) an invite for. */
export async function flagInvites(ids: string[], flag: InviteFlag, opts: { onlyWithEvent?: boolean; event?: FlowEvent } = {}) {
  if (!ids.length) return
  let q = supabaseAdmin.from("client_interviews").update({ invite_status: flag }).in("id", ids)
  if (opts.onlyWithEvent !== false) q = q.not("calendar_event_id", "is", null)
  await q
  await pingAdmin(ids, opts.event)
}

/** Interview events admin turns into emails / Google invites / HR alerts. */
export type FlowEvent = "requested" | "client_new_times" | "client_picked" | "cancelled" | "restored"
export async function pingEvent(ids: string[], event: FlowEvent) {
  return pingAdmin(ids, event)
}

export async function pingAdmin(ids: string[], event?: FlowEvent) {
  const secret = process.env.EMPLOYER_SYNC_SECRET || ""
  const base = (process.env.ADMIN_PORTAL_URL || "https://admin.gatihire.com").replace(/\/$/, "")
  if (!secret || !ids.length) return
  try {
    await fetch(`${base}/api/internal/interview-sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-sync-secret": secret },
      body: JSON.stringify(event ? { ids, event } : { ids }),
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    /* admin's sweep will pick it up */
  }
}
