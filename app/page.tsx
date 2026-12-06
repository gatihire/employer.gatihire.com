import Link from "next/link"
import { redirect } from "next/navigation"
import { getViewer, otherCompanies } from "@/lib/auth/viewer"
import { listInterviews, listRoles, pendingOffers, recentActivity, type ActivityItem, type ClientInterview, type RoleSummary } from "@/lib/data"
import { buildTodo, daysSince, fmtWhen, offerTodo, roundName, upcoming, waitingOnGatiHire } from "@/lib/home"
import { REJECT_REASONS, STAGE_LABEL, type Stage } from "@/lib/stages"
import TopBar from "@/components/TopBar"
import HowItWorks from "@/components/HowItWorks"

export const dynamic = "force-dynamic"

function ago(iso: string) {
  const m = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.floor(h / 24)
  return d === 1 ? "yesterday" : `${d} days ago`
}
const MODE: Record<string, string> = { video: "Video call", phone: "Phone call", in_person: "In person" }

function RoleRow({ r }: { r: RoleSummary }) {
  const c = r.counts
  const inInterview = c.interview_r1 + c.interview_r2
  const parts = [
    c.pending ? <><b>{c.pending}</b> to review</> : null,
    c.on_hold ? <><b>{c.on_hold}</b> on hold</> : null,
    inInterview ? <><b>{inInterview}</b> in interviews</> : null,
    c.offer ? <><b>{c.offer}</b> offer{c.offer === 1 ? "" : "s"}</> : null,
    c.rejected ? <><b>{c.rejected}</b> not selected</> : null,
  ].filter(Boolean)
  return (
    <li>
      <Link className="pt-role" href={`/roles/${r.jobId}`}>
        <div className="pt-role-title">
          {r.title}{r.location ? <span className="pt-sub" style={{ fontWeight: 400 }}> · {r.location}</span> : null}
          {r.newSinceVisit > 0 && r.lastSeenAt ? <> <span className="pt-new">{r.newSinceVisit} new</span></> : null}
        </div>
        <div className="pt-role-right">
          <span className={`pt-btn sm${c.pending ? " primary" : ""}`} aria-hidden>{c.pending ? "Review" : "Open"}</span>
        </div>
        <div className="pt-role-meta">
          {parts.length ? parts.map((p, i) => <span key={i}>{i ? " · " : ""}{p}</span>) : "No candidates yet"}
          <span className="pt-sub"> · {r.total} shared, last {ago(r.lastSharedAt)}</span>
        </div>
      </Link>
    </li>
  )
}

function DateBox({ iso }: { iso: string }) {
  const d = new Date(iso)
  const day = d.toLocaleDateString("en-IN", { day: "numeric", timeZone: "Asia/Kolkata" })
  const mon = d.toLocaleDateString("en-IN", { month: "short", weekday: "short", timeZone: "Asia/Kolkata" })
  return <div className="pt-date" aria-hidden><b>{day}</b><span>{mon}</span></div>
}

function Upcoming({ items }: { items: ClientInterview[] }) {
  return (
    <section className="pt-section" aria-label="Upcoming interviews">
      <div className="pt-section-head"><h2 className="pt-h2">Upcoming interviews</h2><span className="pt-small">Times in IST</span></div>
      <ul className="pt-list">
        {items.map((iv) => (
          <li key={iv.id} className="pt-when">
            <DateBox iso={iv.chosenStart!} />
            <div>
              <div className="pt-strong">{iv.candidate} · {roundName(iv.round)}</div>
              <div className="pt-small">
                {fmtWhen(iv.chosenStart!)} · {iv.jobTitle}
                {iv.mode ? ` · ${MODE[iv.mode] || iv.mode}` : ""}{iv.interviewer ? ` · with ${iv.interviewer}` : ""}
              </div>
              {iv.meetLink ? <div className="pt-small"><a href={iv.meetLink} target="_blank" rel="noopener noreferrer" className="pt-link">Join Google Meet</a></div> : iv.location ? <div className="pt-small">{/^https?:\/\//.test(iv.location) ? <a href={iv.location} target="_blank" rel="noopener noreferrer" className="pt-link">Join link</a> : iv.location}</div> : null}
            </div>
            <Link className="pt-btn sm" href={`/roles/${iv.jobId}?c=${iv.shareCandidateId}`}>Open</Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Waiting({ items }: { items: ClientInterview[] }) {
  return (
    <section className="pt-section" aria-label="Waiting on GatiHire">
      <div className="pt-section-head"><h2 className="pt-h2">Waiting on candidates</h2></div>
      <ul className="pt-list">
        {items.map((iv) => (
          <li key={iv.id} className="pt-when" style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}>
            <div>
              <div className="pt-strong">
                {iv.candidateResponse === "not_interested" ? `GatiHire is checking with ${iv.candidate}`
                  : iv.escalatedAt ? `GatiHire is following up with ${iv.candidate}`
                  : iv.proposedSlots.length ? `Waiting for ${iv.candidate} to pick a time` : `Waiting for ${iv.candidate}'s times`}
              </div>
              <div className="pt-small">
                {roundName(iv.round)} · {iv.jobTitle} · {iv.candidateNotifiedAt ? `sent ${ago(iv.candidateNotifiedAt)}` : `requested ${ago(iv.createdAt)}`}
                {iv.proposedSlots.length ? ` · your times: ${iv.proposedSlots.slice(0, 3).map((s) => fmtWhen(s.start)).join(", ")}` : ""}
              </div>
            </div>
            <span className="pt-status gh">{iv.escalatedAt || iv.candidateResponse === "not_interested" ? "GatiHire on it" : "With candidate"}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Activity({ items }: { items: ActivityItem[] }) {
  if (!items.length) return null
  const verb = (t: string, reason: string | null) => {
    if (t === "undo") return "undid a change for"
    const st = t.split(":")[1] as Stage
    if (st === "rejected") return `marked not selected${reason ? ` (${REJECT_REASONS.find((r) => r.id === reason)?.label?.toLowerCase() || reason})` : ""}:`
    if (st === "on_hold") return "put on hold:"
    return `moved to ${(STAGE_LABEL[st] || st).toLowerCase()}:`
  }
  return (
    <section className="pt-section" aria-label="Recent activity">
      <h2 className="pt-h2">Your team&apos;s recent decisions</h2>
      <ul className="pt-list pt-activity">
        {items.slice(0, 5).map((a, i) => (
          <li key={i}>
            <span><strong>{a.who.split(" ")[0]}</strong> {verb(a.type, a.reason)} <strong>{a.candidate}</strong>{a.jobTitle ? ` · ${a.jobTitle}` : ""}</span>
            <span className="pt-small" style={{ whiteSpace: "nowrap" }}>{ago(a.at)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default async function Home() {
  const viewer = await getViewer()
  if (!viewer) redirect("/login")
  let roles: RoleSummary[] = []
  let activity: ActivityItem[] = []
  let interviews: ClientInterview[] = []
  let offers: Awaited<ReturnType<typeof pendingOffers>> = []
  let others: { contactId: string; clientName: string }[] = []
  let failed = false
  try {
    ;[roles, activity, interviews, others, offers] = await Promise.all([
      listRoles(viewer.clientId, viewer.contactId),
      recentActivity(viewer.clientId),
      listInterviews(viewer.clientId),
      otherCompanies(viewer),
      pendingOffers(viewer.clientId),
    ])
  } catch {
    failed = true
  }
  const todo = [...buildTodo(roles, interviews), ...offers.map((o) => offerTodo(o))].sort((a, b) => b.weight - a.weight)
  const next = upcoming(interviews)
  const waiting = waitingOnGatiHire(interviews)
  const first = viewer.name.split(" ")[0]
  const hour = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }))
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"

  return (
    <>
      <TopBar clientName={viewer.clientName} viewerName={viewer.name} otherCompanies={others} />
      <main className="pt-scroll">
        <div className="pt-wrap" style={{ display: "flex", flexDirection: "column", gap: 32 }}>
          <header style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <p className="pt-sub">{hello}, {first}</p>
            <h1 className="pt-h1">
              {failed ? "Your hiring with GatiHire" : todo.length ? `You have ${todo.length} thing${todo.length === 1 ? "" : "s"} to do` : "You're all caught up"}
            </h1>
            {!failed && !todo.length && roles.length ? <p className="pt-sub">We&apos;ll email you when GatiHire shares new candidates or needs something from you.</p> : null}
          </header>

          {failed ? (
            <div className="pt-empty">We couldn&apos;t load your roles just now. Refresh the page to try again.</div>
          ) : roles.length === 0 ? (
            <div className="pt-empty">
              <p className="pt-strong" style={{ marginBottom: 4 }}>No candidates shared yet</p>
              When GatiHire shortlists candidates for your roles, they&apos;ll appear here and you&apos;ll get an email.
            </div>
          ) : (
            <>
              <HowItWorks />

              {todo.length ? (
                <section className="pt-section" aria-label="Your to-do">
                  <h2 className="pt-h2">Your to-do</h2>
                  <ul className="pt-list">
                    {todo.map((t, i) => (
                      <li key={i} className="pt-todo">
                        <span className={`pt-todo-ic${t.kind === "review" ? "" : " iv"}`} aria-hidden>{t.kind === "review" ? "✓" : t.kind === "feedback" ? "★" : t.kind === "offer" ? "₹" : "⟳"}</span>
                        <span className="pt-todo-t">{t.title}</span>
                        <Link className="pt-btn primary" href={t.href}>{t.cta}</Link>
                        <span className="pt-todo-d">{t.detail}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {next.length ? <Upcoming items={next} /> : null}
              {waiting.length ? <Waiting items={waiting} /> : null}

              <section className="pt-section" aria-label="Your roles">
                <div className="pt-section-head">
                  <h2 className="pt-h2">Your roles</h2>
                  <span className="pt-small">{roles.length} role{roles.length === 1 ? "" : "s"} · oldest waiting {Math.max(0, ...roles.map((r) => daysSince(r.oldestPendingAt)))} days</span>
                </div>
                <ul className="pt-list pt-roles">{roles.map((r) => <RoleRow key={r.jobId} r={r} />)}</ul>
              </section>

              <Activity items={activity} />
            </>
          )}
        </div>
      </main>
    </>
  )
}
