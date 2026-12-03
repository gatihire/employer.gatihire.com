# Data model

All tables live in the shared Supabase project. Row-level security is on; only the service role (server) reads/writes them. Migrations: `admin.gatihire.com/supabase/migrations/20261203_client_portal.sql`, `20261203_lock_down_rls.sql`, `20261204_partners_portal_contacts.sql`.

## client_contacts — who may sign in and be notified
`id, client_id, name, email (unique per client, lowercase), whatsapp (E.164), designation, is_primary, portal_access, session_version, last_login_at, created_at, updated_at, revoked_at`
- Bump `session_version` to sign a contact out on every device. Set `portal_access=false` or `revoked_at` to remove access.

## client_login_codes
`id, contact_id, code_hash (HMAC, never the code), expires_at (10 min), attempts (max 5), consumed_at (single use), ip, created_at`

## shortlist_shares — one share action by HR
`id, job_id, client_id, token (legacy admin link), title, created_by, created_at, expires_at, email_status, email_error, email_sent_at`

## shortlist_share_candidates — one candidate as the client sees them
`status` ∈ `pending | on_hold | interview_r1 | interview_r2 | offer | rejected | withdrawn`
Also: `application_id, candidate_id, name, client_card (frozen view), card_built_at, hr_note, viewed_at, client_updated_at ("Updated" tag), decided_at, decided_by, decided_by_contact_id, decision_note, pass_reason_code (salary_expectation | experience_gap | skill_gap | location | notice_period | culture_fit | position_filled | other), previous_status, undo_until, withdrawn_at, withdrawn_reason`
- A candidate re-shared later appears once: the newest row wins.

## client_interviews — preferred times from the client
`share_candidate_id, client_id, round, mode, proposed_slots [{start}], note, status (needs_scheduling | proposed | confirmed | reschedule_requested | cancelled | completed), chosen_slot, outcome, …`

## client_events — audit log
`client_id, contact_id, share_id, share_candidate_id, actor_email, type, meta, created_at`
Types: `signed_in, card_viewed, transcript_opened, recording_played, resume_opened, moved:<stage>, undo`.

## call_recordings
`participant_id, storage_path (bucket call-recordings, private), bytes, duration_sec, source_url, archived_at` — Bolna links expire; recordings are copied on call completion.

## Admin compatibility
Admin screens built before the portal speak "approved". `admin.gatihire.com/lib/client-share-status.ts` maps interview_r1 / interview_r2 / offer → "approved" for them.

## Sync with the admin pipeline (`applications.status`)
| Client stage | Admin stage | Only moves from |
|---|---|---|
| interview_r1 / r2 | interview | shortlist, client_review |
| offer | offer | shortlist, client_review, interview |
| rejected | rejected | shortlist, client_review, interview, offer |
| on_hold | (unchanged) | — |
