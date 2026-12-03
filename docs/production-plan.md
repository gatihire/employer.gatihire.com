# Production plan — v1.1 (production, scale, UX)

v1 works and passes access/isolation tests. This is what it needs for production and scale, in execution order. Status is updated as each step lands.

| Step | What | Why | Status |
|---|---|---|---|
| 0 | Journey docs; client-contacts-needed list | Team alignment; 36 real clients have no contact | ✅ Done |
| 1 | DB for scale: indexes (`jobs.client_id`, `shortlist_shares.client_id`…), backfill `shortlist_shares.client_id`, SQL functions `portal_roles` / `portal_board` (one round-trip, slim rows), `client_role_views` | Home took ~3.5 s (4 sequential queries); no index on the portal's filter columns | ⏳ |
| 2 | Slim board + full card on demand (prefetched), immutable card cache, 30 s viewer cache (revocation still instant via session_version), parallel queries, save built cards back | A role with 20 called candidates ≈ 1 MB board — slow on phones and over Upstash's 1 MB value limit | ⏳ |
| 3 | UX: phone board (stage switcher, "Move to…" menu, bottom sheets), optimistic moves + undo countdown, search/filter/sort, "new since last visit", deep link `?c=`, prev/next + shortcuts, interview state on cards, team activity, skeletons, error/offline states, a11y + dark-mode polish | HTML5 drag doesn't work on phones; spec says mobile friendly; no feedback states | ⏳ |
| 4 | Hardening: Origin check, CSP, `__Host-` cookie, require `PORTAL_SECRET`, company picker for multi-client contacts, mail provider abstraction + retry + failure logging, Sentry (PII-scrubbed), `/api/health`, CI | Safe to hand to clients; know when something breaks | ⏳ |
| 5 | Admin Phase 2: Contacts UI; Share window (recipients, proof check + required note, preview, auto-send, per-recipient success/failure with reasons, retry, copy link); labels + "not yet shared" counter; Notify update; Pull back | Without it nothing reaches the portal through the new flow | ⏳ |
| 6 | Reminders (daily cron, working hours, max 4) + Today items (engine + SQL counts) | Nothing stalls; spec step 7 | ⏳ |
| 7 | Keep docs current | — | ongoing |

## Targets
Server p95 < 800 ms per page · board payload < 60 KB for 50 candidates · profile opens < 300 ms (prefetched) · usable one-handed at 360 px.

## Verification
Automated tests (slim board size, viewer cache invalidation, Origin check, optimistic rollback, company picker, reminder selection); seeded e2e with two dummy clients (`@gatihire.invalid`, torn down after); timing on a production build against prod data; admin labels/counter on a real job.
