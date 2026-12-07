import { test } from "node:test"
import assert from "node:assert/strict"
import { interviewTimeline } from "../lib/interviewTimeline"
import { fmtRange, parseDuration } from "../lib/interview"

const base = { status: "proposed", createdAt: "2026-12-04T04:00:00Z", createdBy: "a@x.com", candidateNotifiedAt: "2026-12-04T04:01:00Z", candidateResponse: null, candidateRespondedAt: null, confirmedAt: null, chosenStart: null, durationMin: 45, inviteSent: false, outcome: null, outcomeNote: null, outcomeAt: null, updatedAt: null }
const now = Date.parse("2026-12-06T12:00:00Z")

test("from-to range and durations", () => {
  assert.equal(fmtRange("2026-12-08T05:30:00Z", 45).replace(/ /g, " "), "Tue, 8 Dec, 11:00 am – 11:45 am")
  assert.equal(parseDuration("60"), 60)
  assert.equal(parseDuration(50), 45)
})

test("waiting on the candidate", () => {
  const s = interviewTimeline(base, now)
  assert.deepEqual(s.map((x) => [x.key, x.state]), [["req", "done"], ["sent", "done"], ["resp", "now"], ["conf", "todo"], ["iv", "todo"], ["fb", "todo"]])
})

test("held interview with no feedback asks for it; with feedback it's done", () => {
  const held = { ...base, status: "confirmed", candidateResponse: "picked", candidateRespondedAt: "2026-12-04T06:00:00Z", confirmedAt: "2026-12-04T06:00:05Z", chosenStart: "2026-12-05T05:30:00Z", inviteSent: true }
  const s = interviewTimeline(held, now)
  assert.equal(s.find((x) => x.key === "iv")!.label, "Interview held")
  assert.equal(s.find((x) => x.key === "fb")!.state, "now")
  const fb = interviewTimeline({ ...held, status: "completed", outcome: "not_selected", outcomeAt: "2026-12-05T08:00:00Z" }, now)
  assert.match(fb.at(-1)!.label, /^Feedback: /)
  assert.equal(fb.at(-1)!.state, "done")
})

test("cancelled stops the timeline", () => {
  const s = interviewTimeline({ ...base, status: "cancelled", updatedAt: "2026-12-05T00:00:00Z" }, now)
  assert.equal(s.at(-1)!.key, "cancel")
  assert.ok(!s.some((x) => x.key === "fb"))
})
