import Link from "next/link"
import { redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import { loadWorkspace } from "@/lib/nav"
import { ago } from "@/lib/candidate-ui"
import Shell from "@/components/Shell"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { loadRoleStates } from "@/lib/roleStateData"
import { stateLabel } from "@/lib/roleState"

export const dynamic = "force-dynamic"

export default async function RolesPage() {
  const viewer = await getViewer()
  if (!viewer) redirect("/login?next=/roles")
  const ws = await loadWorkspace(viewer)
  // Roles this client asked for that have no candidates shared yet.
  const shared = new Set(ws.roles.map((r) => r.jobId))
  const { data: req } = await supabaseAdmin.from("jobs").select("id, title, city, location, status, openings, created_at").eq("client_id", viewer.clientId).eq("source", "client_portal").order("created_at", { ascending: false }).limit(20)
  const requested = ((req || []) as any[]).filter((j) => !shared.has(j.id))
  const states = await loadRoleStates(viewer.clientId)
  return (
    <Shell active="roles" viewer={viewer} others={ws.others} counts={ws.counts} title="Roles" actions={<Link className="pt-btn primary" href="/roles/new">Request a new role</Link>}>
      {requested.length ? (
        <section className="pt-section" style={{ marginBottom: 24 }}>
          <h2 className="pt-h2">Requested roles</h2>
          <ul className="pt-list">
            {requested.map((j) => (
              <li key={j.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "14px 18px" }}>
                <div>
                  <div className="pt-strong">{j.title}</div>
                  <div className="pt-small">{[j.city || j.location, j.openings > 1 ? `${j.openings} openings` : null, `requested ${ago(j.created_at)}`].filter(Boolean).join(" · ")}</div>
                </div>
                <span className={`pt-status ${j.status === "open" ? "ok" : "gh"}`}>{j.status === "open" ? "Sourcing candidates" : "GatiHire is reviewing"}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {ws.failed ? (
        <div className="pt-empty">We couldn&apos;t load your roles. Refresh to try again.</div>
      ) : !ws.roles.length ? (
        <div className="pt-empty"><p className="pt-strong" style={{ marginBottom: 6 }}>No roles yet</p><p style={{ marginBottom: 14 }}>Tell us who you need to hire and we&apos;ll start sourcing.</p><Link className="pt-btn primary" href="/roles/new">Request a new role</Link></div>
      ) : (
        <table className="pt-rtable">
          <thead>
            <tr>
              <th>Role</th>
              <th className="n">To review</th>
              <th className="n hide-md">Interviews</th>
              <th className="n hide-md">Offers</th>
              <th className="n hide-md">Shared</th>
              <th className="hide-md">Last shared</th>
              <th aria-label="Open" />
            </tr>
          </thead>
          <tbody>
            {ws.roles.map((r) => {
              const c = r.counts
              return (
                <tr key={r.jobId}>
                  <td>
                    <Link className="title" href={`/roles/${r.jobId}`}>{r.title}</Link>
                    {r.newSinceVisit > 0 && r.lastSeenAt ? <span className="pt-new" style={{ marginLeft: 8 }}>{r.newSinceVisit} new</span> : null}
                    <div className="pt-small">{[r.location, states.get(r.jobId) && states.get(r.jobId)!.state !== "active" ? stateLabel(states.get(r.jobId)!) : null].filter(Boolean).join(" · ")}</div>
                    <div className="pt-small show-md">{[c.interview_r1 + c.interview_r2 ? `${c.interview_r1 + c.interview_r2} interviewing` : null, c.offer ? `${c.offer} offered` : null, `${r.total} shared`].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td className={`n${c.pending ? " hot" : ""}`}>{c.pending || "–"}</td>
                  <td className="n hide-md">{c.interview_r1 + c.interview_r2 || "–"}</td>
                  <td className="n hide-md">{c.offer || "–"}</td>
                  <td className="n hide-md">{r.total}</td>
                  <td className="hide-md pt-small">{ago(r.lastSharedAt)}</td>
                  <td style={{ width: 1 }}><Link className={`pt-btn sm${c.pending ? " primary" : ""}`} href={`/roles/${r.jobId}`}>{c.pending ? "Review" : "Open"}</Link></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </Shell>
  )
}
