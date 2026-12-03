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

export async function sendMail(input: { to: string | string[]; cc?: string[]; subject: string; html: string; text?: string }) {
  const to = Array.isArray(input.to) ? input.to.filter(Boolean).join(",") : input.to
  if (!to) return
  await transporter.sendMail({ from: FROM(), to, cc: input.cc?.length ? input.cc.join(",") : undefined, subject: input.subject, html: input.html, text: input.text })
}

export async function sendLoginCode(input: { to: string; name?: string | null; code: string }) {
  const hello = input.name ? `Hi ${escapeHtml(input.name.split(" ")[0])},` : "Hi,"
  const html = emailShell(`<p style="margin:0 0 12px">${hello}</p>
<p style="margin:0 0 14px">Your sign-in code for GatiHire Partners:</p>
<p style="margin:0 0 16px;font-family:'JetBrains Mono',Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.22em">${input.code}</p>
<p style="margin:0;color:#6e7889;font-size:12.5px">It expires in 10 minutes. If you didn't try to sign in, you can ignore this email.</p>`)
  await sendMail({ to: input.to, subject: `${input.code} is your GatiHire sign-in code`, html, text: `Your GatiHire sign-in code: ${input.code} (expires in 10 minutes)` })
}
