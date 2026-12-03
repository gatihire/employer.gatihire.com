import "server-only"
import nodemailer from "nodemailer"

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT || 465),
  secure: process.env.SMTP_SECURE !== "false",
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
})

const FROM = () => process.env.PORTAL_EMAIL_FROM || "GatiHire Partners <recruiting@truckinzy.com>"

export function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")
}

export function emailShell(body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f6f5f2;font-family:Manrope,Segoe UI,Arial,sans-serif;color:#1e2230">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="520" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e8e6e1;border-radius:12px">
<tr><td style="padding:22px 26px 0;font-weight:800;font-size:16px;letter-spacing:-0.02em">gatihire<span style="color:#d97706">.</span> <span style="font-weight:600;color:#6e7889;font-size:13px">Partners</span></td></tr>
<tr><td style="padding:14px 26px 26px;font-size:14px;line-height:1.55">${body}</td></tr>
</table></td></tr></table></body></html>`
}

/** Turn a provider error into something a person can act on. */
export function explainMailError(err: unknown): string {
  const m = String((err as any)?.message || err || "").toLowerCase()
  const code = Number((err as any)?.responseCode || (err as any)?.code || 0)
  if (/invalid login|auth|535|username and password/.test(m)) return "the mail server rejected our login (check SMTP settings)"
  if (/recipient|mailbox|does not exist|user unknown|550|553|no such user/.test(m) || code === 550) return "the address doesn't exist or bounced"
  if (/quota|rate|too many|421|452|limit/.test(m)) return "the mail provider is limiting sends right now — retry in a few minutes"
  if (/timeout|econnrefused|enotfound|network|etimedout/.test(m)) return "couldn't reach the mail server"
  return "the mail provider refused the message"
}

function htmlToText(html: string) {
  return html.replace(/<br\s*\/?>(?=)/gi, "\n").replace(/<\/(p|tr|h\d|li)>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim()
}

async function viaPostmark(input: { to: string; cc?: string; subject: string; html: string; text: string }) {
  const token = process.env.POSTMARK_SERVER_TOKEN
  if (!token) throw new Error("Postmark not configured")
  const res = await fetch("https://api.postmarkapp.com/email", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", "X-Postmark-Server-Token": token },
    body: JSON.stringify({ From: FROM(), To: input.to, Cc: input.cc, Subject: input.subject, HtmlBody: input.html, TextBody: input.text, MessageStream: process.env.POSTMARK_MESSAGE_STREAM || "outbound" }),
  })
  if (!res.ok) throw new Error(`Postmark ${res.status}: ${(await res.text()).slice(0, 200)}`)
}

/**
 * Send one email: SMTP if configured, otherwise Postmark; one retry after a
 * short pause; a plain-text part on every message. Throws with a readable
 * `reason` (see explainMailError) so callers can show why it failed.
 */
export async function sendMail(input: { to: string | string[]; cc?: string[]; subject: string; html: string; text?: string }) {
  const to = Array.isArray(input.to) ? input.to.filter(Boolean).join(",") : input.to
  if (!to) return
  const msg = { to, cc: input.cc?.length ? input.cc.join(",") : undefined, subject: input.subject, html: input.html, text: input.text || htmlToText(input.html) }
  const attempt = async () => {
    if (process.env.SMTP_USER) await transporter.sendMail({ from: FROM(), ...msg })
    else await viaPostmark(msg)
  }
  try {
    await attempt()
  } catch (first) {
    await new Promise((r) => setTimeout(r, 800))
    try {
      await attempt()
    } catch (err) {
      const e = new Error(explainMailError(err)) as Error & { cause?: unknown }
      e.cause = err
      console.error(JSON.stringify({ level: "error", msg: "email_failed", subject: input.subject, reason: e.message }))
      throw e
    }
  }
}

export async function sendLoginCode(input: { to: string; name?: string | null; code: string }) {
  const hello = input.name ? `Hi ${escapeHtml(input.name.split(" ")[0])},` : "Hi,"
  const html = emailShell(`<p style="margin:0 0 12px">${hello}</p>
<p style="margin:0 0 14px">Your sign-in code for GatiHire Partners:</p>
<p style="margin:0 0 16px;font-family:'JetBrains Mono',Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.22em">${input.code}</p>
<p style="margin:0;color:#6e7889;font-size:12.5px">It expires in 10 minutes. If you didn't try to sign in, you can ignore this email.</p>`)
  await sendMail({ to: input.to, subject: `${input.code} is your GatiHire sign-in code`, html, text: `Your GatiHire sign-in code: ${input.code} (expires in 10 minutes)` })
}
