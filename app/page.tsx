import Link from "next/link"
import { redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import { listRoles, type RoleSummary } from "@/lib/data"
import TopBar from "@/components/TopBar"

export const dynamic = "force-dynamic"

function waited(iso: string | null) {
  if (!iso) return null
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3600_000)
  if (h < 1) return "shared just now"
  if (h < 24) return `oldest waiting ${h} h`
  const d = Math.floor(h / 24)
  return `oldest waiting ${d} day${d === 1 ? "" : "s"}`
}

function RoleRow({ r }: { r: RoleSummary }) {
  const interviews = r.counts.interview_r1 + r.counts.interview_r2
  const seg = (n: number, color: string) => (n > 0 ? <span style={{ width: `${(n / Math.max(r.total, 1)) * 100}%`, background: color }} /> : null)
  return (
    <Link className="pt-role" href={`/roles/${r.jobId}`}>
      <div style={{ minWidth: 0 }}>
        <div className="pt-role-title">{r.title}{r.location ? <span className="pt-sub" style={{ fontWeight: 500 }}> · {r.location}</span> : null}</div>
        <div className="pt-role-meta">
          <span className="mono">{r.total} shared</span>
          {interviews ? <span>{interviews} in interview</span> : null}
          {r.counts.offer ? <span>{r.counts.offer} offer</span> : null}
          {r.counts.pending ? <span>{waited(r.oldestPendingAt)}</span> : null}
        </div>
      </div>
      <div className="pt-role-right">
        <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
          {r.counts.pending > 0 ? <span className="pt-pill brand">{r.counts.pending} pending</span> : <span className="pt-pill ok">Up to date</span>}
          <div className="pt-bar" aria-hidden>
            {seg(interviews, "var(--pt-info)")}{seg(r.counts.offer, "var(--pt-ok)")}{seg(r.counts.rejected, "var(--pt-line2)")}
          </div>
        </div>
        <span className="pt-btn sm" aria-hidden>Review</span>
      </div>
    </Link>
  )
}

export default async function Home() {
  const viewer = await getViewer()
  if (!viewer) redirect("/login")
  let roles: RoleSummary[] = []
  let failed = false
  try { roles = await listRoles(viewer.clientId) } catch { failed = true }
  const waiting = roles.reduce((n, r) => n + r.counts.pending, 0)
  const first = viewer.name.split(" ")[0]
  return (
    <>
      <TopBar clientName={viewer.clientName} viewerName={viewer.name} />
      <main className="pt-scroll">
        <div className="pt-wrap" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="pt-label">Hello {first} · {viewer.clientName}</span>
            <h1 className="pt-h1">{waiting > 0 ? `${waiting} candidate${waiting === 1 ? " is" : "s are"} waiting for your review` : "You're up to date"}</h1>
            <p className="pt-sub">See why we picked each person — their CV match, what they told us, and the AI screening call — then move them to interview or reject.</p>
          </div>
          {failed ? (
            <div className="pt-empty">We couldn't load your roles just now. Refresh the page to try again.</div>
          ) : roles.length === 0 ? (
            <div className="pt-empty">No candidates have been shared with you yet. When GatiHire shortlists candidates for your roles, they'll appear here and you'll get an email.</div>
          ) : (
            <section className="pt-roles" aria-label="Your roles">{roles.map((r) => <RoleRow key={r.jobId} r={r} />)}</section>
          )}
        </div>
      </main>
    </>
  )
}
