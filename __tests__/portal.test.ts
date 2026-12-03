import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
process.env.PORTAL_SECRET = "test-secret"
process.env.NEXT_PUBLIC_SUPABASE_URL ||= "http://localhost:54321"
process.env.SUPABASE_SERVICE_ROLE_KEY ||= "test"

test("stages: allowed moves follow the board", async () => {
  const { canMove, applicationStatusFor, APP_STATUSES_MOVABLE_FROM } = await import("../lib/stages")
  assert.ok(canMove("pending", "interview_r1"))
  assert.ok(canMove("pending", "rejected"))
  assert.ok(canMove("interview_r1", "interview_r2"))
  assert.ok(canMove("interview_r2", "offer"))
  assert.ok(!canMove("pending", "offer"), "can't skip to offer from shortlisted")
  assert.ok(!canMove("rejected", "interview_r1"), "rejected is final (undo only)")
  assert.ok(!canMove("withdrawn", "interview_r1"))
  assert.equal(applicationStatusFor("interview_r2"), "interview")
  assert.equal(applicationStatusFor("offer"), "offer")
  assert.equal(applicationStatusFor("on_hold"), null)
  assert.ok(!APP_STATUSES_MOVABLE_FROM.interview.includes("offer"), "never moves an application backwards")
})

test("session cookie: valid, tampered, expired", async () => {
  const { signSession, verifySession } = await import("../lib/auth/session")
  const ok = signSession("contact-1", 3)
  assert.equal(verifySession(ok)?.c, "contact-1")
  assert.equal(verifySession(ok)?.v, 3)
  const [body, sig] = ok.split(".")
  const forged = Buffer.from(JSON.stringify({ c: "contact-2", v: 3, x: 9999999999 })).toString("base64url")
  assert.equal(verifySession(`${forged}.${sig}`), null, "swapped contact id must fail")
  assert.equal(verifySession(`${body}.x${sig.slice(1)}`), null)
  assert.equal(verifySession(signSession("c", 1, -1)), null, "expired")
  assert.equal(verifySession(undefined), null)
})

test("login codes: six digits, hash bound to contact", async () => {
  const { generateCode, hashCode, normaliseEmail, isEmail } = await import("../lib/auth/codes")
  for (let i = 0; i < 50; i++) assert.match(generateCode(), /^\d{6}$/)
  assert.notEqual(hashCode("a", "123456"), hashCode("b", "123456"))
  assert.equal(hashCode("a", "123456"), hashCode("a", "123456"))
  assert.equal(normaliseEmail("  Sunil@Acme.COM "), "sunil@acme.com")
  assert.ok(isEmail("sunil@acme.com"))
  assert.ok(!isEmail("sunil@acme"))
})

test("move request validation", async () => {
  const { parseMove } = await import("../lib/moveRequest")
  assert.ok("error" in parseMove({ to: "rejected" }), "reject needs a reason")
  assert.ok("error" in parseMove({ to: "rejected", reason: "bad" }))
  assert.ok("error" in parseMove({ to: "withdrawn" }), "clients can't withdraw")
  const ok = parseMove({ to: "rejected", reason: "skill_gap", note: " x ".repeat(400) })
  assert.ok(!("error" in ok) && ok.note!.length <= 500)
  const iv = parseMove({ to: "interview_r1", slots: [{ start: "2000-01-01T10:00:00Z" }, { start: new Date(Date.now() + 86400_000).toISOString() }] })
  assert.ok(!("error" in iv) && iv.slots.length === 1, "past slots dropped")
})

test("client card logic matches admin's copy", () => {
  const admin = path.resolve(__dirname, "../../admin.gatihire.com/lib/client-card.ts")
  if (!fs.existsSync(admin)) return
  const strip = (s: string) => s.replace(/\r/g, "")
  assert.equal(strip(fs.readFileSync(path.resolve(__dirname, "../lib/card/client-card.ts"), "utf8")), strip(fs.readFileSync(admin, "utf8")), "lib/card/client-card.ts drifted from admin — copy it again")
})

test("mail failures are explained in plain words", async () => {
  const { explainMailError } = await import("../lib/mailer")
  assert.match(explainMailError(new Error("Invalid login: 535 5.7.8 Username and Password not accepted")), /rejected our login/)
  assert.match(explainMailError(Object.assign(new Error("550 5.1.1 user unknown"), { responseCode: 550 })), /doesn't exist or bounced/)
  assert.match(explainMailError(new Error("connect ETIMEDOUT")), /couldn't reach/)
})

test("slim summary carries no transcript; notice sorting", async () => {
  const { summarize, noticeDays } = await import("../lib/summary")
  const card: any = {
    headline: { name: "A" }, facts: [], skills: [],
    call: { verdict: "good_fit", available: true, recording_available: true, evidence: [{ label: "X", status: "verified", quote: "secret words" }], transcript: [{ speaker: "candidate", text: "long transcript" }] },
    resume_fit: { score: 80 },
  }
  const s = summarize(card)
  const json = JSON.stringify(s)
  assert.ok(!json.includes("transcript") && !json.includes("secret words"), "board summary must not carry transcript or quotes")
  assert.equal(s.verdict, "good_fit")
  assert.equal(noticeDays("Immediate"), 0)
  assert.equal(noticeDays("2 months"), 60)
  assert.ok(noticeDays("30 days") < noticeDays(null))
})

test("cross-site writes are blocked by middleware", async () => {
  const { middleware } = await import("../middleware")
  const { NextRequest } = await import("next/server")
  const mk = (origin: string | null) => new NextRequest("https://employer.gatihire.com/api/candidates/x/move", {
    method: "POST", headers: { host: "employer.gatihire.com", ...(origin ? { origin } : {}), cookie: "gh_partner=x" },
  })
  assert.equal((await middleware(mk("https://evil.example")))?.status, 403)
  assert.equal((await middleware(mk(null)))?.status, 403)
  assert.notEqual((await middleware(mk("https://employer.gatihire.com")))?.status, 403)
})

test("login next= only allows same-site paths", async () => {
  const src = (await import("node:fs")).readFileSync("app/login/page.tsx", "utf8")
  const re = new RegExp(src.match(/\/(\^\\\/\(\?!\[\\\/\\\\\]\))\//)![1])
  assert.ok(re.test("/roles/x"))
  assert.ok(!re.test("//evil.com"))
  assert.ok(!re.test("/\\evil.com"))
  assert.ok(!re.test("https://evil.com"))
})
