# Auth and security

## Sign-in
1. `POST /api/auth/request-code {email}` — rate limited (5/hour per email, 20/hour per IP). Unregistered email → 403 "No access" (the spec wants this message). Registered → older unused codes retired, new 6-digit code (crypto.randomInt) stored as HMAC(contact, code), emailed.
2. `POST /api/auth/verify {email, code}` — 30/15 min per IP; newest unused code; expired / 5 wrong tries → ask for a new one; constant-time compare; single use (the update that sets `consumed_at` wins).
3. Session cookie `gh_partner`: base64url({c: contact, v: session_version, x: expiry}).HMAC, httpOnly, SameSite=Lax, Secure in production, 30 days.

Keys derive from `PORTAL_SECRET`, falling back to the Supabase service-role key (set `PORTAL_SECRET` in production so rotating Supabase keys doesn't sign everyone out).

## Isolation between clients
- The browser never talks to Supabase; every query runs on the server with the viewer's `client_id`.
- A share is a client's when `shortlist_shares.client_id` matches, or (older shares) when the job's `client_id` matches and the share isn't tagged to another client.
- Anything not owned → 404 (never 403), so nothing reveals that a role exists.
- Tested: a signed-in contact of client A gets 404 on client B's role page and API.

## Revocation
Every request re-reads the contact: revoked, portal access off, or `session_version` changed → signed out immediately (tested).

## Rate limits (Upstash; allow-all if Redis is missing)
code requests per email/IP, verify per IP, 120 API calls/min per contact, 40 decisions/min per contact.

## Requests and headers
- Every non-GET `/api/*` must carry an `Origin` matching the host (middleware) — cross-site writes get 403.
- Production: CSP (`default-src 'self'`, media/images from Supabase storage only, `frame-ancestors 'none'`), HSTS, `__Host-gh_partner` cookie, and the app refuses to sign anything without `PORTAL_SECRET`.
- Always: X-Frame-Options DENY, nosniff, strict referrer, X-Robots-Tag noindex, restrictive Permissions-Policy.

## One email, several companies
The same code is issued for every active contact row with that email; sign-in picks the first match, and the top bar offers "Switch to …" (`POST /api/auth/switch`, only to contacts with the same email).

## Database
RLS locked down on 3 Dec 2026 (`20261203_lock_down_rls.sql`, rollback file alongside): candidates and internal tables are service-role only; the public key can read only published jobs/job sections and a candidate's own row.

## Audit
Every sign-in, résumé open, recording play and decision is logged in `client_events` (spec §7).
