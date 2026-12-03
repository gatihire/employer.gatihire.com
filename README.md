# GatiHire Partners — employer.gatihire.com

Where clients review the candidates GatiHire shortlisted for their roles.
Spec: `PARTNERS_PORTAL_SOLUTION.md` (Partners Portal). Separate from
client.gatihire.com (self-serve product), which this app does not touch.

## How it works
- **Sign in:** registered client contacts (`client_contacts`, managed in admin) enter their work email and get a 6-digit code (`client_login_codes`, 10 min, 5 tries, single use). Session: signed httpOnly cookie, 30 days, re-checked against the contact on every request (revoking access or bumping `session_version` signs them out).
- **Home:** every role with shared candidates, what's pending and for how long.
- **Role:** Kanban (Shortlisted → Interview R1 → R2 → Offer → Rejected) or table; drag, bulk select; profile panel ("Why this candidate": recruiter note, CV match, what they told us, AI screening call with recording, transcript, evidence; resume; profile).
- **Decisions:** move to interview with preferred times, reject with a reason, hold, 10-minute undo. Each move syncs the admin pipeline (forward only), stores interview preferences in `client_interviews`, logs `client_events`, and emails the recruiter + account manager.

## Data
Server-only Supabase service role (`lib/supabaseAdmin.ts`); the browser never talks to Supabase. Every query is scoped to the signed-in contact's `client_id` (`lib/data.ts`). The candidate view comes from `lib/card/client-card.ts` — a copy of admin's `lib/client-card.ts`; a test fails if they drift.

## Env
`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `SMTP_HOST/PORT/SECURE/USER/PASS`, `PORTAL_EMAIL_FROM`, `NEXT_PUBLIC_SITE_URL`, optional `PORTAL_SECRET` (defaults to a key derived from the service-role key), optional `ADMIN_NOTIFY_EMAIL`.

## Scripts
`npm run dev` (port 3002) · `npm run build` · `npm test` · `npm run typecheck`
