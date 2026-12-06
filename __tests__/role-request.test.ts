import { test } from "node:test"
import assert from "node:assert/strict"
import { draftJob, parseRoleRequest } from "../lib/roleRequest"

test("valid request becomes an inactive, client-sourced draft job", () => {
  const p = parseRoleRequest({ title: "Fleet Manager", city: "Pune", openings: "2", expMin: "3", expMax: "6", salaryMin: "30000", salaryMax: "45,000", skills: "Route planning, Excel", urgent: true })
  assert.ok(p.ok)
  if (!p.ok) return
  const j = draftJob(p.value, { id: "c1", name: "OSL" })
  assert.equal(j.status, "inactive")
  assert.equal(j.source, "client_portal")
  assert.deepEqual(j.skills_must_have, ["Route planning", "Excel"])
  assert.equal(j.salary_max, 45000)
  assert.equal(j.urgency_tag, "urgently_hiring")
})

test("clear errors for bad input", () => {
  assert.equal((parseRoleRequest({ title: "", city: "Pune" }) as any).error, "Add the role title.")
  assert.match((parseRoleRequest({ title: "Driver", city: "Pune", expMin: 6, expMax: 2 }) as any).error, /Maximum experience/)
  assert.match((parseRoleRequest({ title: "Driver", city: "Pune", salaryMin: 5 }) as any).error, /monthly salary/)
})
