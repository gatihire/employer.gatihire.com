# Operations

## Environment
| Var | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | same project as admin |
| `PORTAL_SECRET` | **required in production** (the app refuses to sign sessions without it); long random string |
| `POSTMARK_SERVER_TOKEN` | optional — used when SMTP isn't configured |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | cache + rate limits; app works without (no limits, no cache) |
| `SMTP_HOST/PORT/SECURE/USER/PASS`, `PORTAL_EMAIL_FROM` | sign-in codes and HR notifications |
| `NEXT_PUBLIC_SITE_URL` | https://employer.gatihire.com |
| `ADMIN_NOTIFY_EMAIL` | optional extra copy of every client decision |

## Deploy
GitHub repo → Vercel project → domain employer.gatihire.com. Node ≥ 20.9. `npm run build`. Security headers come from `next.config.js`.

## Health
`GET /api/health` → `{ ok, checks: { database, redis, mail, secret } }`, 503 when something required is missing. Point the uptime monitor at it.

## Local
`npm install`, `.env.local` (copy the vars above), `npm run dev` (port 3002), `npm test`, `npm run typecheck`.

## Giving a client access
Add the contact in admin (client page → Contacts) with email (+ WhatsApp). Tell them to open employer.gatihire.com and sign in with that email. Remove access: switch off portal access (signs them out at once).

## Troubleshooting
| Symptom | Check |
|---|---|
| "No access" for a real client | contact exists for that client, `portal_access` true, not revoked, email spelled the same |
| Code email never arrives | SMTP credentials; spam folder; `client_login_codes` has a fresh row; SPF/DKIM for the sender domain |
| Role shows "not available" | the share's `client_id` (or the job's `client_id`) must be that client |
| Recording says unavailable | `call_recordings` row for the participant; run admin `scripts/backfill-call-recordings.ts` |
| Admin board doesn't move after a client decision | the application was already past that stage (sync is forward-only) — expected |

## Test data hygiene
Test contacts use `@gatihire.invalid` emails. After a test, delete the contact (codes cascade) and its `client_events`. Never move or reject real candidates while testing — it emails HR and moves the admin pipeline.
