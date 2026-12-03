# Architecture

```
admin.gatihire.com (HR)                 Supabase Postgres (shared)                 employer.gatihire.com (client)
─────────────────────────               ──────────────────────────                 ───────────────────────────────
AI call → bolna-execution  ───────────▶ phone_screening_participants
  recording archived      ───────────▶ storage: call-recordings (private)
Share with client         ───────────▶ shortlist_shares / _candidates ◀────────── Home, Board, Profile (read)
  builds client_card (frozen)            (status = client stage)        ◀────────── Move / Undo (write, scoped)
Contacts (client page)    ───────────▶ client_contacts               ◀────────── Sign in (codes)
Pipeline, Today           ◀─────────── applications.status            ◀────────── forward-only sync on move
Recruiter/AM inbox        ◀───────────────────────────── email (lib/notify.ts) ◀── on every move
```

## Request flow (portal)
1. `middleware.ts` — no session cookie → `/login` (pages) or 401 (API). Cheap presence check only.
2. Page / route calls `getViewer()` (`lib/auth/viewer.ts`) — verifies the HMAC cookie, then reads the contact row: revoked, portal access off, or `session_version` changed → signed out.
3. Data calls in `lib/data.ts` take `viewer.clientId` and scope every query by it.
4. API routes go through `requireViewer()` (`lib/http.ts`): viewer + per-contact rate limit.

## Where the candidate view comes from
`lib/card/client-card.ts` (identical copy of admin's `lib/client-card.ts`; a test fails on drift) turns internal screening data into the only shape a client sees. Admin freezes it into `shortlist_share_candidates.client_card` when sharing; for older shares without a card, `lib/card/client-card-loader.ts` builds it on read (not saved).

## Reads (one round-trip each)
- Home: `public.portal_roles(client, contact)` — stage counts, oldest wait, new since this contact's last visit.
- Board: `public.portal_board(client, job)` — latest row per candidate with a slim `summary` (no transcripts) and interview state.
- Profile: `GET /api/candidates/[id]/card` — the full card, prefetched on hover/focus.
Both functions are callable by the service role only.

## Caching (Upstash Redis; never required — Redis down means straight to Postgres)
- Versioned entries `emp:{client}:{key}` = `{v, d}`; `emp:{client}:ver` is bumped on moves, views, undo. One `MGET` reads version + entry. Keys: `roles:{contact}`, `activity`, `board:{job}` (60 s).
- Card: `emp:card:{shareCandidateId}` = `{clientId, card}` (10 min); owner checked on every read; admin deletes it when it rebuilds a card.
- Viewer: `emp:viewer:{contact}:v{session_version}` (30 s); admin bumps `session_version` on revoke, so sign-out is immediate.

## Writes and consistency
- Moves use optimistic concurrency (`update … where status = <read status>`); a stale screen gets a 409 naming who changed it.
- Admin `applications.status` moves forward only (interview from shortlist/client_review; offer also from interview; rejected from any of those), and the move records `appFrom/appTo` so undo can restore exactly.
- Undo: within 10 minutes (`undo_until`), restores status, admin stage (if still the one we set), and cancels interview preferences created by that move.

## Code map
| Path | Role |
|---|---|
| `app/login`, `components/LoginForm.tsx` | two-step sign-in |
| `app/page.tsx` | Home |
| `app/roles/[jobId]/page.tsx`, `components/Board.tsx` | board (kanban/table, select, drag, dialogs, undo toast) |
| `components/ProfilePanel.tsx`, `components/MoveDialog.tsx` | profile side panel; move/reject/hold dialog |
| `app/api/auth/*` | request code, verify, logout |
| `app/api/roles/[jobId]` | board JSON (refresh) |
| `app/api/candidates/[id]/{move,undo,media}`, `app/api/candidates/bulk` | decisions, recording/résumé links |
| `app/api/events` | card viewed, transcript opened |
| `lib/stages.ts` | stage machine (pure; used client and server) |
| `lib/data.ts` | all scoped reads/writes |
| `lib/notify.ts`, `lib/mailer.ts` | HR emails, sign-in code email |
