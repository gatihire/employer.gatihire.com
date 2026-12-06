import { test } from "node:test"
import assert from "node:assert/strict"
import { band, city, ctc, notice, snapshot } from "../lib/snapshot"

test("CTC values as they appear in our data", () => {
  assert.equal(ctc("6"), "₹6 L")
  assert.equal(ctc("7.5"), "₹7.5 L")
  assert.equal(ctc("4 LPA"), "₹4 L")
  assert.equal(ctc("0.3 LPA"), "₹0.3 L")
  assert.equal(ctc("650000"), "₹6.5 L")
  assert.equal(ctc("6,50,000"), "₹6.5 L")
  assert.equal(ctc("50000 monthly"), "₹6 L")
  assert.equal(ctc("25k per month"), "₹3 L")
  assert.equal(ctc("12 lakhs"), "₹12 L")
  assert.equal(ctc("1.2 Cr"), "₹1.2 Cr")
  assert.equal(ctc("negotiable"), "negotiable")
  assert.equal(ctc(null), null)
})

test("notice", () => {
  assert.deepEqual(notice("30 Days"), { value: "30 days", days: 30 })
  assert.deepEqual(notice("Immediate"), { value: "Immediate", days: 0 })
  assert.deepEqual(notice("2 months"), { value: "2 months", days: 60 })
})

test("city from messy locations", () => {
  assert.equal(city("Palam Colony, Delhi, India"), "Delhi")
  assert.equal(city("Kolkata, West Bengal, India"), "Kolkata")
  assert.equal(city("Dwarka, New Delhi, India"), "New Delhi")
  assert.equal(city("Gurugram, Haryana, India"), "Gurugram")
  assert.equal(city("Solapur, Maharashtra"), "Solapur")
  assert.equal(city("in creating dashboards"), null)
})

test("bands and signals", () => {
  assert.equal(band(85), "high"); assert.equal(band(65), "mid"); assert.equal(band(45), "low")
  const s = snapshot({
    headline: { name: "Ravi", current_role: "Fleet Supervisor", current_company: "Delhivery", experience_years: 6, location: "Pune, Maharashtra" },
    facts: [{ label: "Notice period", value: "15 days" }, { label: "Expected CTC", value: "6.5" }],
    verdict: "strong_fit", call_available: true, recording_available: true, resume_score: 85,
    must_haves: { met: 4, partial: 2, total: 6 }, why: "Ran a 120-truck fleet",
  })
  assert.deepEqual(s.cv, { score: 85, band: "high" })
  assert.equal(s.call?.label, "Strong on call")
  assert.equal(s.mustHaves, "5/6 must-haves")
  assert.deepEqual(s.facts.map((f) => f.value), ["6 yrs", "15 days", "₹6.5 L", "Pune"])
  assert.equal(s.facts[1].good, true)
  const cvOnly = snapshot({ headline: { name: "A", current_role: null, current_company: null, experience_years: null, location: null }, facts: [], verdict: null, call_available: false, recording_available: false, resume_score: 60, cv_counts: { pros: 4, gaps: 2 } })
  assert.equal(cvOnly.call, null); assert.equal(cvOnly.noCall, true); assert.equal(cvOnly.cvLine, "4 strengths · 2 gaps")
})

test("client never sees a negative verdict or a low score", () => {
  const base = { headline: { name: "A", current_role: null, current_company: null, experience_years: null, location: null }, facts: [], call_available: true, recording_available: false }
  for (const verdict of ["possible_fit", "not_fit"]) {
    const s = snapshot({ ...base, verdict, resume_score: 45 })
    assert.equal(s.call?.label, "Screened by call")
    assert.equal(s.cv, null)
    assert.equal(s.cvReviewed, true)
  }
  const ok = snapshot({ ...base, verdict: "good_fit", resume_score: 72 })
  assert.equal(ok.call?.label, "Good on call")
  assert.equal(ok.cv?.score, 72)
  const all = JSON.stringify([snapshot({ ...base, verdict: "not_fit", resume_score: 10 }), snapshot({ ...base, verdict: "possible_fit", resume_score: 59 })])
  assert.ok(!/weak|worth a talk/i.test(all))
})
