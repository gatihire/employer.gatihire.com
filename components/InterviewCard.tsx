"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Icon } from "./Icon"

export type IvCardData = {
  id: string
  candidate: string
  jobId: string
  jobTitle: string
  shareCandidateId: string
  round: number
  mode: string | null
  start: string
  durationMin: number
  interviewer: string | null
  meetLink: string | null
  location: string | null
  candidateRsvp: string | null
  clientRsvp: string | null
}

const IST = "Asia/Kolkata"
const MODE: Record<string, string> = { video: "Video call", phone: "Phone call", in_person: "In person" }
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: IST })
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: IST })

function until(ms: number) {
  const m = Math.round(ms / 60000)
  if (m < 1) return "now"
  if (m < 60) return `in ${m} min`
  const h = Math.round(m / 60)
  return h < 24 ? `in ${h} h` : `in ${Math.round(h / 24)} d`
}

const RSVP: Record<string, { text: string; tone: string }> = {
  accepted: { text: "accepted", tone: "ok" },
  declined: { text: "declined", tone: "bad" },
  tentative: { text: "maybe", tone: "" },
}

/** One booked interview: time, who, Join Google Meet (live 15 min before), RSVPs. */
export default function InterviewCard({ iv, showDay = true }: { iv: IvCardData; showDay?: boolean }) {
  const [now, setNow] = useState(() => Date.now())
  const [copied, setCopied] = useState(false)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t) }, [])
  const start = Date.parse(iv.start)
  const end = start + iv.durationMin * 60_000
  const live = now >= start - 15 * 60_000 && now <= end
  const soon = !live && start - now < 3 * 3600_000 && start > now
  const first = iv.candidate.split(" ")[0]
  const href = `/roles/${iv.jobId}?c=${iv.shareCandidateId}`
  const c = iv.candidateRsvp ? RSVP[iv.candidateRsvp] : null
  const copy = async () => {
    if (!iv.meetLink) return
    await navigator.clipboard.writeText(iv.meetLink).catch(() => {})
    setCopied(true); setTimeout(() => setCopied(false), 1500)
  }
  return (
    <li className="pt-ivcard">
      <div className="pt-ivtime" aria-hidden>
        <b>{time(iv.start).replace(/\s?(am|pm)$/i, "")}</b>
        <span>{showDay ? day(iv.start) : time(iv.start).match(/am|pm/i)?.[0]?.toUpperCase()}</span>
      </div>
      <div className="pt-ivmain">
        <Link href={href} className="t" style={{ textDecoration: "none", color: "inherit" }}>{iv.candidate}</Link>
        <span className="m">{[`${time(iv.start)} – ${time(new Date(end).toISOString())}`, iv.round >= 2 ? "Second interview" : "First interview", iv.jobTitle, iv.mode ? (iv.mode === "video" && iv.meetLink ? "Google Meet" : MODE[iv.mode] || iv.mode) : null, iv.interviewer ? `with ${iv.interviewer}` : null].filter(Boolean).join(" · ")}</span>
        <span className="sr-only">{day(iv.start)}, {time(iv.start)} to {time(new Date(end).toISOString())} IST</span>
        <div className="pt-ivchips">
          {live ? <span className="pt-chipx soon"><Icon name="clock" size={13} />Live now</span> : soon ? <span className="pt-chipx soon"><Icon name="clock" size={13} />{until(start - now)}</span> : null}
          {c ? <span className={`pt-chipx ${c.tone}`}>{c.tone === "ok" ? <Icon name="check" size={13} /> : null}{first} {c.text}</span> : <span className="pt-chipx">{first} hasn&apos;t replied to the invite</span>}
          {iv.clientRsvp === "declined" ? <span className="pt-chipx bad">Your team declined</span> : null}
          {!iv.meetLink && iv.location ? <span className="pt-chipx">{/^https?:\/\//.test(iv.location) ? "Video link in invite" : iv.location}</span> : null}
        </div>
      </div>
      <div className="pt-ivact">
        {iv.meetLink ? (
          <>
            <button className="pt-iconbtn" onClick={copy} aria-label="Copy Meet link" title={copied ? "Copied" : "Copy Meet link"}><Icon name={copied ? "check" : "copy"} /></button>
            <a className={`pt-btn ${live ? "meet" : ""}`} href={iv.meetLink} target="_blank" rel="noopener noreferrer"><Icon name="video" />{live ? "Join now" : "Google Meet"}</a>
          </>
        ) : iv.location && /^https?:\/\//.test(iv.location) ? (
          <a className="pt-btn" href={iv.location} target="_blank" rel="noopener noreferrer">Join link</a>
        ) : null}
        <Link className="pt-btn" href={href}>Open</Link>
      </div>
    </li>
  )
}
