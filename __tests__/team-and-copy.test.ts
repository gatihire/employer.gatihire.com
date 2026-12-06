import { test } from "node:test"
import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { inviteMode, removeProblem } from "../lib/team"

test("same company domain joins now; Gmail or another domain needs GatiHire", () => {
  assert.equal(inviteMode("asha@osl.in", "ravi@osl.in"), "instant")
  assert.equal(inviteMode("asha@osl.in", "ravi@OSL.in"), "instant")
  assert.equal(inviteMode("asha@osl.in", "ravi@gmail.com"), "request")
  assert.equal(inviteMode("asha@gmail.com", "ravi@gmail.com"), "request")
  assert.equal(inviteMode("asha@osl.in", "ravi@other.in"), "request")
})

test("you can't remove yourself or the last person", () => {
  assert.ok(removeProblem({ selfId: "a", targetId: "a", activeCount: 3 }))
  assert.ok(removeProblem({ selfId: "a", targetId: "b", activeCount: 1 }))
  assert.equal(removeProblem({ selfId: "a", targetId: "b", activeCount: 2 }), null)
})

/** UI copy stays plain: no reassurance filler, no dash asides in strings. */
test("no filler phrases or em-dash asides in portal copy", () => {
  const banned = [/no password needed/i, /don't worry/i, /it takes a minute/i, /just reply/i]
  const files: string[] = []
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(f) && files.push(p) } }
  for (const d of ["app", "components", "lib"]) walk(join(__dirname, "..", d))
  for (const f of files) {
    if (f.endsWith("email-kit.ts")) continue
    const lines = readFileSync(f, "utf8").split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
    for (const l of lines) {
      for (const b of banned) assert.ok(!b.test(l), `${f}: ${l.trim()}`)
      assert.ok(!/ — /.test(l), `${f}: dash aside: ${l.trim().slice(0, 120)}`)
    }
  }
})
