import { NextRequest, NextResponse } from "next/server"
import { contactsForEmail, generateCode, isEmail, issueCode, normaliseEmail } from "@/lib/auth/codes"
import { sendLoginCode } from "@/lib/mailer"
import { codeRequestByEmailRL, codeRequestByIpRL } from "@/lib/rateLimit"
import { ipOf } from "@/lib/http"

export const runtime = "nodejs"

/**
 * Step 1 of sign-in. Registered contacts get a code by email. The answer says
 * whether access exists (the spec wants unregistered people to see "No
 * access"), but never reveals anything else about the account.
 */
export async function POST(req: NextRequest) {
  const body: any = await req.json().catch(() => ({}))
  const email = normaliseEmail(body?.email)
  if (!isEmail(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 })

  const ip = ipOf(req)
  const [byEmail, byIp] = await Promise.all([codeRequestByEmailRL.limit(email), codeRequestByIpRL.limit(ip)])
  if (!byEmail.success || !byIp.success) {
    return NextResponse.json({ error: "Too many codes requested. Wait a while, then try again." }, { status: 429 })
  }

  const contacts = await contactsForEmail(email)
  if (!contacts.length) {
    return NextResponse.json({ ok: false, noAccess: true, error: "This email doesn't have access. Contact your GatiHire account manager." }, { status: 403 })
  }
  // One person may be a contact at two clients: one code works for each.
  const contact = contacts[0]
  try {
    const code = generateCode()
    for (const c of contacts) await issueCode(c.id, ip, code)
    await sendLoginCode({ to: contact.email, name: contact.name, code })
  } catch (err: any) {
    // The reason stays in server logs (never shown to the visitor).
    console.error(JSON.stringify({ level: "error", msg: "login_code_send_failed", reason: String(err?.message || err).slice(0, 300) }))
    return NextResponse.json({ error: "We couldn't send the code just now. Try again in a minute." }, { status: 502 })
  }
  return NextResponse.json({ ok: true })
}
