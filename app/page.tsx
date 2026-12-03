import Link from "next/link"
import { redirect } from "next/navigation"
import { getViewer, otherCompanies } from "@/lib/auth/viewer"
import { listRoles, recentActivity, type ActivityItem, type RoleSummary } from "@/lib/data"
import { REJECT_REASONS, STAGE_LABEL, type Stage } from "@/lib/stages"
import TopBar from "@/components/TopBar"

export const dynamic = "force-dynamic"

function ago(iso: string) {
  const m = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.floor(h / 24)
  return d === 1 ? "yesterday" : `${d} days ago`
}
function waitLabel(iso: string | null) {
  if (!iso) return null
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3600_000)
  if (h < 24) return "waiting since today"
  const d = Math.floor(h / 24)
  return `oldest waiting ${d} day${d === 1 ? "" : "s"}`
}

const BAR: { stage: Stage[]; color: string; label: string }[] = [
  { stage: ["pending", "on_hold"], color: "var(--pt-brand)", label: "Shortlisted" },
  { stage: ["interview_r1"], color: "#60a5fa", label: "R1" },
  { stage: ["interview_r2"], color: "var(--pt-info)", label: "R2" },
  { stage: ["offer"], color: "var(--pt-ok)", label: "Offer" },
  { stage: ["rejected", "withdrawn"], color: "var(--pt-line2)", label: "Closed" },
]

function RoleRow({ r }: { r: RoleSummary }) {
  const urgent = r.counts.pending > 0
  return (
    <Link className="pt-role" href={`/roles/${r.jobId}`}>
      <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        <div className="pt-role-title">
          {r.title}
          {r.location ? <span className="pt-sub" style={{ fontWeight: 500 }}> · {r.location}</span> : null}
          {r.newSinceVisit > 0 && r.lastSeenAt ? <span className="pt-tag" style={{ marginLeft: 8, verticalAlign: "middle" }}>{r.newSinceVisit} new</span> : null}
        </div>
        <div className="pt-stagebar" aria-label="Candidates by stage">
          {BAR.map((b) => {
            const n = b.stage.reduce((s, st) => s + (r.counts[st] || 0), 0)
            return n > 0 ? <span key={b.label} style={{ flex: n, background: b.color }} title={`${b.label}: ${n}`} /> : null
          })}
        </div>
        <div className="pt-role-meta">
          {BAR.map((b) => {
            const n = b.stage.reduce((s, st) => s + (r.counts[st] || 0), 0)
            return n > 0 ? <span key={b.label}><span className="mono">{n}</span> {b.label}</span> : null
          })}
        </div>
      </div>
      <div className="pt-role-right">
        <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end" }}>
          {urgent ? <span className="pt-pill brand">{r.counts.pending} to review</span> : <span className="pt-pill ok">Up to date</span>}
          {urgent ? <span className="pt-sub" style={{ fontSize: 12 }}>{waitLabel(r.oldestPendingAt)}</span> : null}
        </div>
        <span className={`pt-btn sm${urgent ? " dark" : ""}`} aria-hidden>{urgent ? "Review" : "Open"}</span>
      </div>
    </Link>
  )
}

function Activity({ items }: { items: ActivityItem[] }) {
  if (!items.length) return null
  const verb = (t: string, reason: string | null) => {
    if (t === "undo") return "undid a change for"
    const st = t.split(":")[1] as Stage
    if (st === "rejected") return `rejected${reason ? ` (${REJECT_REASONS.find((r) => r.id === reason)?.label?.toLowerCase() || reason})` : ""}`
    if (st === "on_hold") return "put on hold"
    return `moved to ${STAGE_LABEL[st] || st}:`
  }
  return (
    <section className="pt-section" aria-label="Recent activity">
      <h2 className="pt-label">Your team, recently</h2>
      <ol className="pt-activity">
        {items.map((a, i) => (
          <li key={i}>
            <span><strong>{a.who.split(" ")[0]}</strong> {verb(a.type, a.reason)} <strong>{a.candidate}</strong>{a.jobTitle ? <span className="pt-sub"> · {a.jobTitle}</span> : null}</span>
            <span className="pt-sub mono" style={{ fontSize: 11.5, whiteSpace: "nowrap" }}>{ago(a.at)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default async function Home() {
  const viewer = await getViewer()
  if (!viewer) redirect("/login")
  let roles: RoleSummary[] = []
  let activity: ActivityItem[] = []
  let others: { contactId: string; clientName: string }[] = []
  let failed = false
  try {
    ;[roles, activity, others] = await Promise.all([listRoles(viewer.clientId, viewer.contactId), recentActivity(viewer.clientId), otherCompanies(viewer)])
  } catch {
    failed = true
  }
  const waiting = roles.reduce((n, r) => n + r.counts.pending, 0)
  const fresh = roles.reduce((n, r) => n + (r.lastSeenAt ? r.newSinceVisit : 0), 0)
  const first = viewer.name.split(" ")[0]
  const waitingRoles = roles.filter((r) => r.counts.pending > 0)
  const otherRoles = roles.filter((r) => r.counts.pending === 0)

  return (
    <>
      <TopBar clientName={viewer.clientName} viewerName={viewer.name} otherCompanies={others} />
      <main className="pt-scroll">
        <div className="pt-wrap" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <header style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="pt-label">Hello {first} · {viewer.clientName}</span>
            <h1 className="pt-h1">
              {waiting > 0 ? `${waiting} candidate${waiting === 1 ? " is" : "s are"} waiting for your review` : "You're up to date"}
            </h1>
            <p className="pt-sub">
              {fresh > 0 ? <strong style={{ color: "var(--pt-text)" }}>{fresh} new since your last visit. </strong> : null}
              Each profile shows why we picked them — CV match, what they told us, and their AI screening call.
            </p>
          </header>

          {failed ? (
            <div className="pt-empty">We couldn't load your roles just now. Refresh the page to try again.</div>
          ) : roles.length === 0 ? (
            <div className="pt-empty">
              <strong style={{ color: "var(--pt-text)" }}>Nothing shared yet.</strong> When GatiHire shortlists candidates for your roles, they'll appear here and you'll get an email.
            </div>
          ) : (
            <>
              {waitingRoles.length ? (
                <section className="pt-section" aria-label="Waiting on you">
                  <h2 className="pt-label">Waiting on you</h2>
                  <div className="pt-roles">{waitingRoles.map((r) => <RoleRow key={r.jobId} r={r} />)}</div>
                </section>
              ) : null}
              {otherRoles.length ? (
                <section className="pt-section" aria-label="Other roles">
                  <h2 className="pt-label">{waitingRoles.length ? "Other roles" : "Your roles"}</h2>
                  <div className="pt-roles">{otherRoles.map((r) => <RoleRow key={r.jobId} r={r} />)}</div>
                </section>
              ) : null}
              <Activity items={activity} />
            </>
          )}
        </div>
      </main>
    </>
  )
}
