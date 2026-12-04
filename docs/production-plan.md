# Production plan — v1.1 (production, scale, UX)

v1 works and passes access/isolation tests. This is what it needs for production and scale, in execution order. Status is updated as each step lands.

| Step | What | Why | Status |
|---|---|---|---|
| 0 | Journey docs; client-contacts-needed list | Team alignment; 36 real clients have no contact | ✅ Done |
| 1 | DB for scale: indexes (`jobs.client_id`, `shortlist_shares.client_id`…), backfill `shortlist_shares.client_id`, SQL functions `portal_roles` / `portal_board` (one round-trip, slim rows), `client_role_views` | Home took ~3.5 s (4 sequential queries); no index on the portal's filter columns | ✅ Done (migration `20261204_partners_portal_scale.sql`; functions revoked from anon/authenticated) |
| 2 | Slim board + full card on demand (prefetched), immutable card cache, 30 s viewer cache (revocation still instant via session_version), parallel queries, save built cards back | A role with 20 called candidates ≈ 1 MB board — slow on phones and over Upstash's 1 MB value limit | ✅ Done — board 12 KB; versioned cache in one MGET; card cached with owner |
| 3 | UX: phone board (stage switcher, "Move to…" menu, bottom sheets), optimistic moves + undo countdown, search/filter/sort, "new since last visit", deep link `?c=`, prev/next + shortcuts, interview state on cards, team activity, skeletons, error/offline states, a11y + dark-mode polish | HTML5 drag doesn't work on phones; spec says mobile friendly; no feedback states | ✅ Done |
| 4 | Hardening: Origin check, CSP, `__Host-` cookie, require `PORTAL_SECRET`, company picker for multi-client contacts, mail provider abstraction + retry + failure logging, Sentry (PII-scrubbed), `/api/health`, CI | Safe to hand to clients; know when something breaks | ✅ Done except Sentry (needs a DSN — add `@sentry/nextjs` when one is created) |
| 5 | Admin Phase 2: Contacts UI; Share window (recipients, proof check + required note, preview, auto-send, per-recipient success/failure with reasons, retry, copy link); labels + "not yet shared" counter; Notify update; Pull back | Without it nothing reaches the portal through the new flow | ⏳ |
| 6 | Reminders (daily cron, working hours, max 4) + Today items (engine + SQL counts) | Nothing stalls; spec step 7 | ⏳ |
| 7 | Keep docs current | — | ongoing |

## Targets
Server p95 < 800 ms per page · board payload < 60 KB for 50 candidates · profile opens < 300 ms (prefetched) · usable one-handed at 360 px.

## Verification
Automated tests (slim board size, viewer cache invalidation, Origin check, optimistic rollback, company picker, reminder selection); seeded e2e with two dummy clients (`@gatihire.invalid`, torn down after); timing on a production build against prod data; admin labels/counter on a real job.

## Measured (3–4 Dec, production build on a laptop in India → Supabase/Upstash; Vercel near the database will be lower)
| | v1 | v1.1 |
|---|---|---|
| Board payload, 15 candidates | 26 KB (would be ~1 MB with call transcripts) | 12 KB, never includes transcripts |
| Board page (warm) | ~1.1 s | 0.45–0.7 s |
| Profile open | in-page | 0.28 s cached, prefetched on hover |
| Home (warm) | ~0.7–1 s | ~0.7–1 s (one RPC + one MGET; network-bound from the laptop) |

## Known behaviour
- A role that isn't the client's renders "This page isn't available" with **HTTP 200**, because route skeletons (`loading.tsx`) start streaming before the check. No data is sent; the API returns 404.

## Step 5 status (admin, commit aacd15e — committed locally, not yet pushed/deployed)
| Item | Status |
|---|---|
| Client page → Contacts (add/edit/access toggle/remove, sign-out on revoke, copy sign-in link) | ✅ |
| Job pipeline bulk bar → **Share with client** (3 steps, proof check with required note, email preview, inline Add contact) | ✅ |
| `POST /api/jobs/[id]/client-share` (share, move to Client review, employer cache refresh, per-contact email + 1 retry, `email_sent`/`email_failed` events) | ✅ |
| Result panel + toast: sent / partial / failed per recipient with reason; Retry failed; Copy sign-in link | ✅ |
| Share labels on pipeline cards, "N not yet shared" counter, jobs-list badge | ⏳ next |
| Notify client of update / Pull back | ⏳ next |
| Steps 6 (reminders, Today items) | ⏳ |

## v2 (4 Dec)
| Item | Status |
|---|---|
| A — light hiring-desk UI, plain-language stages, Home to-do, list-first role page, candidate modal, résumé in the portal (pdf.js; Word → text) | ✅ pushed (e4d030a) |
| B — interview flow, client side (request, reschedule, pick offered time, feedback incl. no-shows, offer response, .ics) | ✅ pushed (b9577fd) |
| B/C migration `20261206_interview_flow` | ✅ applied |
| C — admin Client updates (needs action, upcoming, activity, badge) + HR actions with client emails and .ics | ✅ committed in admin (b3ec8c5), push pending approval |
| Reminders — day-before interview, one feedback chase (in the 10:00 IST cron) | ✅ same admin commit |
| WhatsApp to candidates (templates) | ⏳ copy-message for now |
