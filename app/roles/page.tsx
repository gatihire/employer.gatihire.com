import Link from "next/link"
import { redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import { loadWorkspace } from "@/lib/nav"
import { ago } from "@/lib/candidate-ui"
import Shell from "@/components/Shell"

export const dynamic = "force-dynamic"

export default async function RolesPage() {
  const viewer = await getViewer()
  if (!viewer) redirect("/login?next=/roles")
  const ws = await loadWorkspace(viewer)
  return (
    <Shell active="roles" viewer={viewer} others={ws.others} counts={ws.counts} title="Roles">
      {ws.failed ? (
        <div className="pt-empty">We couldn&apos;t load your roles. Refresh to try again.</div>
      ) : !ws.roles.length ? (
        <div className="pt-empty"><p className="pt-strong" style={{ marginBottom: 6 }}>No roles yet</p><p>Roles appear here once GatiHire shares candidates with you.</p></div>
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
                    {r.location ? <div className="pt-small">{r.location}</div> : null}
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
