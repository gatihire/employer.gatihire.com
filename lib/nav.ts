import "server-only"
import { otherCompanies, type Viewer } from "@/lib/auth/viewer"
import { listInterviews, listRoles, pendingOffers, type ClientInterview, type RoleSummary } from "@/lib/data"
import { buildTodo, offerTodo, type TodoItem } from "@/lib/home"

export type NavCounts = { todo: number; roles: number; interviews: number }
export type Workspace = {
  roles: RoleSummary[]
  interviews: ClientInterview[]
  offers: Awaited<ReturnType<typeof pendingOffers>>
  others: { contactId: string; clientName: string }[]
  todo: TodoItem[]
  counts: NavCounts
  failed: boolean
}

const WEEK = 7 * 86400_000

/** Interviews confirmed for the next 7 days (what the sidebar badge counts). */
export function thisWeek(interviews: ClientInterview[], now = Date.now()) {
  return interviews.filter((iv) => iv.status === "confirmed" && iv.chosenStart && Date.parse(iv.chosenStart) > now - 60 * 60_000 && Date.parse(iv.chosenStart) < now + WEEK)
}

/**
 * Everything the shell and Home need, in one go (each loader is cached for
 * 60 s per client, so the sidebar costs nothing extra on other pages).
 */
export async function loadWorkspace(viewer: Viewer): Promise<Workspace> {
  try {
    const [roles, interviews, offers, others] = await Promise.all([
      listRoles(viewer.clientId, viewer.contactId),
      listInterviews(viewer.clientId),
      pendingOffers(viewer.clientId),
      otherCompanies(viewer),
    ])
    const todo = [...buildTodo(roles, interviews), ...offers.map((o) => offerTodo(o))].sort((a, b) => b.weight - a.weight)
    return {
      roles, interviews, offers, others, todo, failed: false,
      counts: { todo: todo.length, roles: roles.filter((r) => r.counts.pending > 0).length, interviews: thisWeek(interviews).length },
    }
  } catch {
    return { roles: [], interviews: [], offers: [], others: [], todo: [], failed: true, counts: { todo: 0, roles: 0, interviews: 0 } }
  }
}

/** How to reach GatiHire (no personal names: the team, one inbox). */
export function gatiContact() {
  const phone = (process.env.GATIHIRE_SUPPORT_PHONE || "").trim() || null
  const whatsapp = (process.env.GATIHIRE_SUPPORT_WHATSAPP || phone || "").replace(/[^\d]/g, "") || null
  return { email: (process.env.HR_INBOX || "hr@truckinzy.com").trim(), phone, whatsapp }
}
