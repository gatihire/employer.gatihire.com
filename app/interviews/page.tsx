import Link from "next/link"
import { redirect } from "next/navigation"
import { getViewer } from "@/lib/auth/viewer"
import type { ClientInterview } from "@/lib/data"
import { fmtWhen, ivCard, roundName, waitingLine } from "@/lib/home"
import { loadWorkspace } from "@/lib/nav"
import { ago } from "@/lib/candidate-ui"
import Shell from "@/components/Shell"
import InterviewCard from "@/components/InterviewCard"

export const dynamic = "force-dynamic"

type Tab = "upcoming" | "scheduling" | "past"
const IST = "Asia/Kolkata"
const dayKey = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: IST })

function bucket(start: number, now: number) {
  const d = dayKey(start)
  if (d === dayKey(now)) return "Today"
  if (d === dayKey(now + 86400_000)) return "Tomorrow"
  if (start < now + 7 * 86400_000) return "This week"
  return "Later"
}

const OUTCOME: Record<string, string> = {
  advance: "Moved to next round", offer: "Offer", not_selected: "Not selected",
  candidate_no_show: "Candidate didn't join", client_no_show: "Your team couldn't make it", needs_reschedule: "Needs another time",
}

/** What the client should do about an interview that's being scheduled (null = nothing, we're on it). */
function action(iv: ClientInterview): { text: string; tone: "you" | "gh"; cta?: string } {
  const f = iv.candidate.split(" ")[0]
  if (iv.status === "reschedule_requested") return { text: iv.outcome === "candidate_no_show" ? `${f} missed the interview` : iv.rescheduleBy === "client" ? "Send new times" : `${f} needs other times`, tone: "you", cta: "Choose times" }
  if (iv.status === "needs_scheduling" && iv.offeredSlots.length) return { text: `${iv.offeredBy === "candidate" ? `${f} suggested` : "GatiHire offered"} ${iv.offeredSlots.length} time${iv.offeredSlots.length === 1 ? "" : "s"}`, tone: "you", cta: "Pick a time" }
  return { text: waitingLine(iv), tone: "gh" }
}

export default async function InterviewsPage({ searchParams }: { searchParams: { tab?: string } }) {
  const viewer = await getViewer()
  if (!viewer) redirect("/login?next=/interviews")
  const ws = await loadWorkspace(viewer)
  const now = Date.now()
  const all = ws.interviews
  const upcoming = all.filter((iv) => iv.status === "confirmed" && iv.chosenStart && Date.parse(iv.chosenStart) + iv.durationMin * 60_000 > now).sort((a, b) => a.chosenStart!.localeCompare(b.chosenStart!))
  const scheduling = all.filter((iv) => ["proposed", "needs_scheduling", "reschedule_requested"].includes(iv.status)).sort((a, b) => Number(action(b).tone === "you") - Number(action(a).tone === "you") || b.createdAt.localeCompare(a.createdAt))
  const past = all.filter((iv) => (iv.status === "confirmed" || iv.status === "completed") && iv.chosenStart && Date.parse(iv.chosenStart) + iv.durationMin * 60_000 <= now).sort((a, b) => Number(!b.outcome) - Number(!a.outcome) || b.chosenStart!.localeCompare(a.chosenStart!))
  const needYou = scheduling.filter((iv) => action(iv).tone === "you").length + past.filter((iv) => !iv.outcome).length
  const tab: Tab = searchParams.tab === "scheduling" || searchParams.tab === "past" ? searchParams.tab : "upcoming"

  const groups: [string, ClientInterview[]][] = []
  for (const iv of upcoming) {
    const b = bucket(Date.parse(iv.chosenStart!), now)
    const g = groups.find(([k]) => k === b)
    g ? g[1].push(iv) : groups.push([b, [iv]])
  }

  return (
    <Shell active="interviews" viewer={viewer} others={ws.others} counts={ws.counts} title="Interviews">
      <div className="pt-ptabs" role="tablist">
        <Link href="/interviews" role="tab" aria-selected={tab === "upcoming"}>Upcoming {upcoming.length ? <b className="pt-badge navy">{upcoming.length}</b> : null}</Link>
        <Link href="/interviews?tab=scheduling" role="tab" aria-selected={tab === "scheduling"}>Scheduling {scheduling.length ? <b className={`pt-badge${scheduling.some((iv) => action(iv).tone === "you") ? " orange" : ""}`}>{scheduling.length}</b> : null}</Link>
        <Link href="/interviews?tab=past" role="tab" aria-selected={tab === "past"}>Past {past.some((iv) => !iv.outcome) ? <b className="pt-badge orange">{past.filter((iv) => !iv.outcome).length}</b> : null}</Link>
      </div>
      {needYou && tab === "upcoming" ? <p className="pt-sub" style={{ marginTop: -8, marginBottom: 16 }}>{needYou} interview{needYou === 1 ? " needs" : "s need"} something from you in Scheduling or Past.</p> : null}

      {ws.failed ? <div className="pt-empty">We couldn&apos;t load interviews. Refresh to try again.</div> : null}

      {!ws.failed && tab === "upcoming" ? (
        upcoming.length ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {groups.map(([label, list]) => (
              <section key={label} className="pt-section">
                <h2 className="pt-dayhead">{label}</h2>
                <ul className="pt-list">{list.map((iv) => <InterviewCard key={iv.id} iv={ivCard(iv)} showDay={label !== "Today" && label !== "Tomorrow"} />)}</ul>
              </section>
            ))}
          </div>
        ) : <div className="pt-empty"><p className="pt-strong" style={{ marginBottom: 6 }}>No interviews booked</p><p>Move a candidate to Interview and suggest a few times. We take it from there.</p></div>
      ) : null}

      {!ws.failed && tab === "scheduling" ? (
        scheduling.length ? (
          <ul className="pt-list">
            {scheduling.map((iv) => {
              const a = action(iv)
              const times = iv.offeredSlots.length ? iv.offeredSlots : iv.proposedSlots
              return (
                <li key={iv.id} className="pt-todo">
                  <span className={`pt-todo-ic${a.tone === "gh" ? " iv" : ""}`} aria-hidden>{a.tone === "gh" ? "…" : "!"}</span>
                  <span className="pt-todo-t">{iv.candidate} <span className={`pt-status ${a.tone}`} style={{ marginLeft: 8 }}>{a.text}</span></span>
                  <Link className={`pt-btn${a.cta ? " primary" : ""}`} href={`/roles/${iv.jobId}?c=${iv.shareCandidateId}`}>{a.cta || "Open"}</Link>
                  <span className="pt-todo-d">{roundName(iv.round)} · {iv.jobTitle}{times.length ? ` · ${times.slice(0, 3).map((s) => fmtWhen(s.start)).join(", ")}` : ""} · {iv.candidateNotifiedAt ? `sent ${ago(iv.candidateNotifiedAt)}` : `requested ${ago(iv.createdAt)}`}</span>
                </li>
              )
            })}
          </ul>
        ) : <div className="pt-empty">Nothing being scheduled right now.</div>
      ) : null}

      {!ws.failed && tab === "past" ? (
        past.length ? (
          <ul className="pt-list">
            {past.map((iv) => (
              <li key={iv.id} className="pt-todo">
                <span className={`pt-todo-ic${iv.outcome ? " iv" : ""}`} aria-hidden>{iv.outcome ? "✓" : "★"}</span>
                <span className="pt-todo-t">{iv.candidate} {iv.outcome ? <span className="pt-status ok" style={{ marginLeft: 8 }}>{OUTCOME[iv.outcome] || iv.outcome.replace(/_/g, " ")}</span> : <span className="pt-status you" style={{ marginLeft: 8 }}>Feedback needed</span>}</span>
                <Link className={`pt-btn${iv.outcome ? "" : " primary"}`} href={`/roles/${iv.jobId}?c=${iv.shareCandidateId}`}>{iv.outcome ? "Open" : "Give feedback"}</Link>
                <span className="pt-todo-d">{roundName(iv.round)} · {iv.jobTitle} · {fmtWhen(iv.chosenStart!)}</span>
              </li>
            ))}
          </ul>
        ) : <div className="pt-empty">No past interviews yet.</div>
      ) : null}
    </Shell>
  )
}
