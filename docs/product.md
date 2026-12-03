# Product

## Who uses what
| Who | Where | Does |
|---|---|---|
| Client contact (hiring manager, client HR) | employer.gatihire.com | Reviews shared candidates, moves them through interview rounds, rejects with a reason |
| GatiHire recruiter / HR | admin.gatihire.com | Shortlists, shares with the client, schedules interviews, sees client decisions |
| Account manager | admin + email | Told about every client decision; owns the client relationship |

## Journey
1. **HR shortlists** a candidate in admin after the AI screening call.
2. **HR shares** selected candidates with the client (admin). Each candidate gets a frozen *client card* (see data-model.md). The client's contacts are emailed.
3. **Client signs in** with their work email and a 6-digit code (only registered contacts get in).
4. **Home** lists every role with shared candidates: pending count, interviews, offers, oldest wait.
5. **Role board** — Kanban by default: Shortlisted → Interview R1 → Interview R2 → Offer → Rejected. Table view as an alternative.
6. **Profile panel** answers "why this candidate?": recruiter's note, CV match (has / missing), what they told us (CTC, notice, relocation — with source), the AI screening call (verdict, strengths, what to explore, recording, transcript, evidence quotes per requirement), résumé, full profile, contact actions.
7. **Decide**: move to interview (optional preferred date/times), move on to R2 / Offer, reject (reason required), hold. **10-minute undo** after every move. Bulk moves for several candidates.
8. **GatiHire is told** by email (recruiter + account manager), the admin pipeline moves forward, and interview preferences land in `client_interviews` for HR to schedule.

## Screens and states
| Screen | States handled |
|---|---|
| Sign in (email → code) | no access (unregistered), too many requests, code wrong / expired / too many tries, resend cooldown 45 s, offline |
| Home | nothing shared yet, all up to date, N waiting, load failure |
| Role board | empty role, column empty, candidate withdrawn ("No longer available"), New (not opened), Updated (card refreshed after share), On hold |
| Profile panel | no AI call (résumé-only share), no recording, transcript hidden (unreliable speech-to-text), decided (who, when, reason, note), preferred times |
| Move dialog | reason required for reject, past slots dropped, conflict (someone else moved it), offline |
| Not found | another client's role, wrong link — never reveals whether it exists |

## Stage rules
- Shortlisted (pending / on hold) → Interview R1, Rejected, Hold
- Interview R1 → Interview R2, Offer, Rejected
- Interview R2 → Offer, Rejected
- Offer → Rejected
- Rejected and Withdrawn are final for the client (undo within 10 minutes is the only way back)

## Copy rules
Plain, operational, Indian business English. Name things the way a hiring manager does ("Move to interview", "Notice period", "Expected CTC"). Errors say what happened and what to do. No exclamation marks, no emoji, no "AI-powered".

## Decisions (3 Dec 2026)
- Separate app and repo; domain employer.gatihire.com; client.gatihire.com untouched.
- Sign-in: email + 6-digit code, registered contacts only, ~30 days per device.
- Kanban by default with table toggle; profile in a side panel.
- Clients see full candidate details: contact, résumé, recording, transcript.

## Not in v1 (spec §12)
Client chat, client-side interview scheduling (clients only give preferred times), side-by-side comparison, offer management, WhatsApp login codes.
