import { test } from "node:test"
import assert from "node:assert/strict"
import { parseRoleState, stateLabel } from "../lib/roleState"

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
