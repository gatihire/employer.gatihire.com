import Link from "next/link"
import { redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import { recentActivity, type ActivityItem, type RoleSummary } from "@/lib/data"
import { ivCard, roundName, upcoming, waitingLine, waitingOnGatiHire } from "@/lib/home"
import { loadWorkspace } from "@/lib/nav"
import { ago } from "@/lib/candidate-ui"
import { REJECT_REASONS, STAGE_LABEL, type Stage } from "@/lib/stages"
import Shell from "@/components/Shell"
import InterviewCard from "@/components/InterviewCard"
import { Icon, type IconName } from "@/components/Icon"

export const dynamic = "force-dynamic"

function verb(t: string, reason: string | null) {
  if (t === "undo") return "undid a change for"
  const st = t.split(":")[1] as Stage
  if (st === "rejected") return `marked not a fit${reason ? ` (${REJECT_REASONS.find((r) => r.id === reason)?.label?.toLowerCase() || reason})` : ""}:`
  if (st === "on_hold") return "put on hold:"
  return `moved to ${(STAGE_LABEL[st] || st).toLowerCase()}:`
}

const SEG: { key: string; label: string; cls: string; n: (r: RoleSummary) => number }[] = [
  { key: "review", label: "To review", cls: "seg-review", n: (r) => r.counts.pending },
  { key: "hold", label: "On hold", cls: "seg-hold", n: (r) => r.counts.on_hold },
  { key: "iv", label: "Interviewing", cls: "seg-iv", n: (r) => r.counts.interview_r1 + r.counts.interview_r2 },
  { key: "offer", label: "Offer", cls: "seg-offer", n: (r) => r.counts.offer },
  { key: "no", label: "Not a fit", cls: "seg-no", n: (r) => r.counts.rejected },
]

function Pipeline({ r }: { r: RoleSummary }) {
  const parts = SEG.map((s) => ({ ...s, v: s.n(r) })).filter((s) => s.v > 0)
  const total = parts.reduce((n, p) => n + p.v, 0) || 1
  return (
    <Link href={`/roles/${r.jobId}`} className="pt-pipe">
      <div className="pt-pipe-top">
        <div style={{ minWidth: 0 }}>
          <div className="pt-pipe-title">{r.title}{r.newSinceVisit > 0 && r.lastSeenAt ? <span className="pt-new" style={{ marginLeft: 8 }}>{r.newSinceVisit} new</span> : null}</div>
          <div className="pt-small">{[r.location, `${r.total} shared`, `last ${ago(r.lastSharedAt)}`].filter(Boolean).join(" · ")}</div>
        </div>
        <span className={`pt-btn sm${r.counts.pending ? " primary" : ""}`}>{r.counts.pending ? `Review ${r.counts.pending}` : "Open"}</span>
      </div>
      <div className="pt-bar" aria-hidden>{parts.map((p) => <i key={p.key} className={p.cls} style={{ width: `${(p.v / total) * 100}%` }} />)}</div>
      <div className="pt-legend">{parts.map((p) => <span key={p.key}><i className={p.cls} />{p.label} <b>{p.v}</b></span>)}</div>
    </Link>
  )
}

function Stat({ href, icon, n, label, attn }: { href?: string; icon: IconName; n: number; label: string; attn?: boolean }) {
  const inner = (
    <>
      <span className="pt-stat-ic"><Icon name={icon} size={18} /></span>
      <span className="pt-stat-t"><b>{n}</b><span>{label}</span></span>
    </>
  )
  const cls = `pt-stat${attn && n ? " attn" : ""}${n ? "" : " zero"}`
  return href ? <Link href={href} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>
}

export default async function Home() {
  const viewer = await getViewer()
  if (!viewer) redirect("/login")
  const ws = await loadWorkspace(viewer)
  let activity: ActivityItem[] = []
  try { activity = await recentActivity(viewer.clientId) } catch {}

  const next = upcoming(ws.interviews)
  const waiting = waitingOnGatiHire(ws.interviews)
  const toReview = ws.roles.reduce((n, r) => n + r.counts.pending, 0)
  const interviewing = ws.roles.reduce((n, r) => n + r.counts.interview_r1 + r.counts.interview_r2, 0)
  const first = viewer.name.split(" ")[0]
  const hour = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }))
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
  const top = ws.todo[0]
  const rest = ws.todo.slice(1)

  return (
    <Shell active="home" viewer={viewer} others={ws.others} counts={ws.counts}>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <section className="pt-hero">
          <div>
            <p className="pt-hero-k">{hello}, {first}</p>
            <h1>{ws.failed ? "Your hiring with GatiHire" : top ? top.title : ws.roles.length ? "You're all caught up" : "Welcome to GatiHire"}</h1>
            <p className="pt-hero-d">
              {ws.failed ? "We couldn't load your workspace. Refresh to try again."
                : top ? top.detail
                : ws.roles.length ? "We'll email you when there's something new."
                : "Your shortlisted candidates will appear here. We email you when they're ready."}
            </p>
          </div>
          {top ? <Link href={top.href} className="pt-btn attn lg">{top.cta}<Icon name="arrow" size={16} /></Link>
            : !ws.failed && !ws.roles.length ? <Link href="/roles/new" className="pt-btn attn lg">Request a role<Icon name="arrow" size={16} /></Link> : null}
        </section>

        {!ws.failed && ws.roles.length ? (
          <>
            <div className="pt-stats">
              <Stat href="/roles" icon="check" n={toReview} label="To review" attn />
              <Stat href="/interviews" icon="calendar" n={ws.counts.interviews} label="Interviews this week" />
              <Stat href="/interviews?tab=scheduling" icon="clock" n={waiting.length} label="Being scheduled" />
              <Stat icon="team" n={interviewing} label="In interviews" />
            </div>

            <div className="pt-home">
              <div>
                {rest.length ? (
                  <section className="pt-section" aria-label="Also to do">
                    <h2 className="pt-h2">Also to do</h2>
                    <ul className="pt-list">
                      {rest.map((t, i) => (
                        <li key={i} className="pt-todo">
                          <span className="pt-todo-ic iv" aria-hidden><Icon name={t.kind === "review" ? "check" : "calendar"} size={16} /></span>
                          <span className="pt-todo-t">{t.title}</span>
                          <Link className="pt-btn" href={t.href}>{t.cta}</Link>
                          <span className="pt-todo-d">{t.detail}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                <section className="pt-section" aria-label="Your roles">
                  <div className="pt-section-head"><h2 className="pt-h2">Your roles</h2><Link href="/roles" className="pt-link" style={{ fontSize: 13.5 }}>All roles</Link></div>
                  <div className="pt-pipes">{ws.roles.slice(0, 5).map((r) => <Pipeline key={r.jobId} r={r} />)}</div>
                </section>

                {waiting.length ? (
                  <section className="pt-section" aria-label="Being scheduled">
                    <h2 className="pt-h2">Being scheduled</h2>
                    <ul className="pt-list">
                      {waiting.slice(0, 5).map((iv) => (
                        <li key={iv.id} className="pt-mini">
                          <span className="pt-status gh">{waitingLine(iv)}</span>
                          <span className="pt-small">{roundName(iv.round)} · {iv.jobTitle} · {iv.candidateNotifiedAt ? `sent ${ago(iv.candidateNotifiedAt)}` : `requested ${ago(iv.createdAt)}`}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </div>

              <div>
                <section className="pt-section" aria-label="Next interviews">
                  <div className="pt-section-head"><h2 className="pt-h2">Next interviews</h2>{next.length ? <Link href="/interviews" className="pt-link" style={{ fontSize: 13.5 }}>See all</Link> : null}</div>
                  {next.length ? (
                    <ul className="pt-list pt-compact">{next.slice(0, 3).map((iv) => <InterviewCard key={iv.id} iv={ivCard(iv)} />)}</ul>
                  ) : (
                    <div className="pt-card pt-pad pt-how2">
                      <p className="pt-strong">No interviews booked yet</p>
                      <ol>
                        <li><b>1</b><span>Choose <em>Interview</em> on a candidate and suggest 2 or 3 times.</span></li>
                        <li><b>2</b><span>The candidate picks one. Everyone gets a Google Calendar invite.</span></li>
                        <li><b>3</b><span>Join on Google Meet from here or from the invite.</span></li>
                      </ol>
                    </div>
                  )}
                </section>

                {activity.length ? (
                  <section className="pt-section" aria-label="Team activity">
                    <h2 className="pt-h2">Team activity</h2>
                    <ul className="pt-list pt-activity">
                      {activity.slice(0, 5).map((a, i) => (
                        <li key={i}>
                          <span><strong>{a.who.split(" ")[0]}</strong> {verb(a.type, a.reason)} <strong>{a.candidate}</strong></span>
                          <span className="pt-small" style={{ whiteSpace: "nowrap" }}>{ago(a.at)}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </Shell>
  )
}
