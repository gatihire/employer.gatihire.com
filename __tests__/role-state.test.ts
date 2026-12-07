import { test } from "node:test"
import assert from "node:assert/strict"
import { parseRoleState, stateLabel } from "../lib/roleState"
import { afterInterviewOutcome } from "../lib/stages"
import { parseMove } from "../lib/moveRequest"

test("role state rules", () => {
  assert.equal((parseRoleState({ state: "paused" }) as any).error, "Tell us why it's paused.")
  const p = parseRoleState({ state: "paused", reason: "budget" })
  assert.ok(p.ok && p.value.reason === "budget")
  const f = parseRoleState({ state: "filled", headcount: 3 })
  assert.ok(f.ok && f.value.hired === 3)
  assert.equal((parseRoleState({ state: "active", headcount: 0 }) as any).error, "Headcount should be between 1 and 500.")
  assert.equal(stateLabel({ state: "paused", reason: "budget", headcount: null, hired: null, updatedAt: null }), "Paused · budget not approved")
  assert.equal(stateLabel({ state: "active", reason: null, headcount: 4, hired: null, updatedAt: null }), "Active · hiring 4")
})

test("moving on after an interview records its outcome and carries feedback", () => {
  assert.equal(afterInterviewOutcome("rejected"), "not_selected")
  assert.equal(afterInterviewOutcome("offer"), "offer")
  assert.equal(afterInterviewOutcome("interview_r2"), "advance")
  assert.equal(afterInterviewOutcome("on_hold"), null)
  const m = parseMove({ to: "offer", feedback: "  Strong on ops  " }) as any
  assert.equal(m.feedback, "Strong on ops")
})

test("calendar feed token round-trips and rejects tampering", async () => {
  process.env.PORTAL_SECRET = "test-secret"
  const { feedToken, parseFeedToken, buildFeed } = await import("../lib/calendarFeed")
  const id = "11111111-2222-3333-4444-555555555555"
  const t = feedToken(id, 3)
  assert.deepEqual(parseFeedToken(`${t}.ics`), { contactId: id, version: 3 })
  assert.equal(parseFeedToken(t.replace(".3.", ".4.")), null)
  const ics = buildFeed("GatiHire interviews · Acme", [{ uid: "x", start: "2026-12-08T05:30:00.000Z", durationMin: 45, title: "Interview: A, B", description: "Join: https://meet.google.com/abc", location: null }])
  assert.match(ics, /DTSTART:20261208T053000Z/)
  assert.match(ics, /SUMMARY:Interview: A\\, B/)
})

test("display tidy-up for titles, places and years", async () => {
  const { tidyTitle, tidyPlace, yearsLabel } = await import("../lib/tidy")
  assert.equal(tidyTitle("Logistics Sales & Marketing Manager ( City Incharge )"), "Logistics Sales & Marketing Manager (City Incharge)")
  assert.equal(tidyPlace("kolkata"), "Kolkata")
  assert.equal(tidyPlace("NEW DELHI"), "New Delhi")
  assert.equal(tidyPlace("Sector 25, Gurugram"), "Sector 25, Gurugram")
  assert.equal(yearsLabel(13.6), "13+ yrs")
  assert.equal(yearsLabel(4), "4 yrs")
  assert.equal(yearsLabel(1), "1 yr")
  assert.equal(yearsLabel(0.5), "Under 1 yr")
  assert.equal(yearsLabel(0), null)
})
