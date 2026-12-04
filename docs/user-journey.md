# End-to-end user journey — GatiHire

From a client's opening to a candidate joining, across the three surfaces:
**admin.gatihire.com** (GatiHire HR, recruiters, account managers), **employer.gatihire.com** (client contacts — this app), and **WhatsApp / AI call** (candidates).

Legend: ✅ success state the person sees · ⚠️ failure state and what they do next. Items marked *(planned)* are in [production-plan.md](production-plan.md) and not built yet.

---

## Stage 0 — The client is set up (once per client) · HR / Account manager, admin

| Step | Who | Where | What they do | What the system does |
|---|---|---|---|---|
| 0.1 | AM | Admin → Clients | Creates the client (name, website, logo) | Client record |
| 0.2 | AM | Client page → **Contacts** *(planned UI; data model live)* | Adds each person who will review candidates: name, **work email**, **WhatsApp**, designation; ticks **Portal access** | `client_contacts` row; that email can now sign in to the portal |
| 0.3 | AM | — | Tells the client: "You'll get an email when we share candidates; sign in at employer.gatihire.com with your work email" | — |

✅ Contact shows "Portal access · never signed in".
⚠️ Missing email or WhatsApp → the client is flagged "Not ready to share" on the client page and in the share window. See [client-contacts-needed.md](client-contacts-needed.md) for who is missing today.

---

## Stage 1 — The role is opened · HR, admin

| Step | Who | What they do | System |
|---|---|---|---|
| 1.1 | HR | Creates the job: title, JD, must-haves, experience, salary range, location; links it to the client | Job record (`jobs.client_id`) |
| 1.2 | HR | Sources candidates: résumé upload, database matches, LinkedIn/Juicebox | Candidates parsed; **CV-vs-job fit** scored (Gemini) |

---

## Stage 2 — Candidates are screened · System + candidate, WhatsApp / AI call

| Step | Who | What happens |
|---|---|---|
| 2.1 | System → candidate | WhatsApp: role, location, salary range, "interested?" — collects current/expected CTC, notice, relocation, reason for change |
| 2.2 | Candidate | Picks a time, or says call now |
| 2.3 | System | **AI screening call** (Bolna; English by default, switches to Hinglish on a real Hindi answer) — warm-up, 3 topics from the JD and CV, follow-ups; ends early if clearly irrelevant, extends for strong candidates |
| 2.4 | System | Call scored: coverage, evidence per must-have with the candidate's own words, summary, strengths, concerns, verdict; **recording archived** to private storage |

✅ HR sees the call result on the candidate (score, verdict, summary, transcript, recording).
⚠️ No answer / voicemail / cut short → automatic retry ladder; "needs follow-up" if it keeps failing. A partial call is never shown to the client as a full screening.

---

## Stage 3 — HR shortlists · HR, admin job board

| Step | What HR does | What they see |
|---|---|---|
| 3.1 | Reviews the call result and CV match | Results sheet: summary, evidence, transcript, recording |
| 3.2 | Moves good candidates to **Shortlist** | Card label **🆕 Not shared** *(planned)*; column header "**3 shortlisted, not yet shared**" *(planned)*; jobs list badge "3 not shared" *(planned)* |

---

## Stage 4 — HR shares with the client · HR, admin (the share window) *(planned UI; backend ready)*

1. **Select** candidates on the board (checkboxes) → **Share with client**.
2. The share window has three numbered parts — nothing hidden:
   1. **Who gets it** — the client's portal contacts with name, email, WhatsApp, each ticked by default.
      ⚠️ No contact → red panel "**This client has no portal contact**" with **Add contact** right there.
   2. **Candidates** — each with its proof: ✓ CV match · ✓ WhatsApp answers · ✓ AI call.
      ⚠️ Little or no proof → "**Why are you recommending them?**" becomes required; Send stays disabled with the reason shown until it's filled.
   3. **Preview** — the exact email the client will get.
3. **Send.** For each selected candidate the system freezes a **client card** (what the client may see — never internal scores, costs or prompts), moves the application to **Client review**, and **emails every ticked contact automatically**, each with their own sign-in link (email pre-filled).
4. **Result, on screen and kept on the share:**
   - ✅ "**Sent to Sunil (sunil@acme.com) and Meera ✓ · 3 candidates · 11:42**" — cards now show **⏳ Shared · waiting**.
   - ⚠️ Per recipient, in plain words — e.g. "**Email to meera@acme.com failed: the address bounced**", "mail server rejected our login", "no email on file". Buttons: **Retry failed** and **Copy sign-in link** (to send by WhatsApp yourself). The share itself is saved; cards show **Shared · email not sent** until a retry succeeds.
   - Partial success shows both.

Later, per candidate:
- **Notify client of update** — after a new call result or corrected details: card rebuilt, client sees **Updated**, contacts emailed.
- **Pull back** — candidate no longer available: client sees **No longer available**, any interview preferences cancelled.

---

## Stage 5 — The client is told · Client contact, email (WhatsApp *(planned, templates pending approval)*)

> **Subject:** 3 candidates ready for your review — Fleet Manager
> Hi Sunil, we've shortlisted 3 candidates for your Fleet Manager role in Delhi:
> • Ravi Kumar — Fleet Operations, 8 yrs · Good fit
> • …
> **[ Review candidates ]**
> No CVs attached, no phone numbers in the email — everything is in the portal.

---

## Stage 6 — The client signs in · Client, employer.gatihire.com (built)

| Step | What they do | ✅ | ⚠️ |
|---|---|---|---|
| 6.1 | Click **Review candidates** (or open employer.gatihire.com) | Sign-in page with their email filled in | — |
| 6.2 | **Send code** | "Check your email" — code valid 10 min, resend after 45 s | Unregistered email: "This email doesn't have access. Contact your GatiHire account manager." · Too many requests: "Wait a while, then try again." · Mail problem: "We couldn't send the code just now." |
| 6.3 | Type the 6-digit code (auto-submits) | Signed in on this device for 30 days | Wrong: "That code isn't right." · Expired / 5 wrong tries: "Ask for a new one." |

---

## Stage 7 — The client reviews · employer.gatihire.com (built)

**Home** — "Hello Sunil · Acme Logistics — **5 candidates are waiting for your review**"; one row per role: pending, interviews, offers, oldest wait, **Review**.

**Role board** — Kanban: **Shortlisted → Interview R1 → Interview R2 → Offer → Rejected** (or Table). Cards: name, role · company, experience · notice · expected CTC, verdict; tags **New** (not opened yet), **Updated**, **On hold**, **No longer available**.

**Profile panel — "Why this candidate"**
- *Why we picked them* — the recruiter's one-liner.
- *CV matches the job* — score; has / missing.
- *What they told us* — current/expected CTC, notice, relocation, reason for change (with source: application / WhatsApp / CV).
- *AI screening call* — verdict, strengths, what to explore in your interview; **▶ Listen**, **Read transcript**, **Questions asked** (each requirement: confirmed / partly / not covered, with the candidate's own words — click to jump to it in the transcript).
- *Resume* (opens the file), *Profile* (all details), **Call / WhatsApp / Email** the candidate.

Every résumé open, recording play and decision is logged.

---

## Stage 8 — The client decides · employer.gatihire.com (built)

| Action | How | Then |
|---|---|---|
| **Move to interview** | Button, drag, or bulk | Optional note + **preferred date/times** (several) |
| **Move on** to Interview R2 / **Offer** | Same | Optional note |
| **Reject** | Same | **Reason required** (salary expectation, experience gap, skill gap, location, notice period, culture fit, position filled, other) + optional note |
| **Hold** | Same | Stays on the list |

✅ Toast "Moved to Interview R1: Ravi. GatiHire has been told." with **Undo** (10 minutes).
⚠️ Someone at the client already moved them → "Priya already moved this candidate to Interview R1. Refresh to see it." · Offline → "Nothing was saved — try again." · Not an allowed move → explained, nothing changes.

---

## Stage 9 — GatiHire acts on the decision · HR, admin

| Trigger | HR sees | HR does |
|---|---|---|
| Client moved to interview | Email "Sunil moved Ravi Kumar to Interview R1 — Fleet Manager" with the preferred times; pipeline card moves to **Interview**; Today item "**Schedule interview**" *(planned)* | Calls the candidate, confirms a time; records it → client sees "**Interview Thu 3 pm**" on the card *(planned)* |
| Client rejected | Email with reason + note; card → **Rejected (reason)** | Polite close with the candidate; reasons feed sourcing |
| Client silent | Day 1 and day 2 reminders to the client (max 4, working hours) *(planned)*; day 4 → Today item "**Call Sunil — 3 candidates waiting 4 days**" *(planned)* | Calls the client |
| Offer | Client moves to **Offer** → admin **Offer** | Offer → joining → (later) post-joining check-in |

---

## Stage 10 — Access housekeeping · AM, admin

- Contact leaves the company → **switch off portal access** (signed out everywhere at once).
- Role closed → candidates stay visible read-only; reminders stop.
- Test contacts (`@gatihire.invalid`) are deleted after any test.

---

## What each person never sees
- **Client:** internal scores (coverage, CV-vs-call gap), call cost, retries, AI prompts, WhatsApp history, other clients' roles (they get "not available", never "forbidden").
- **Candidate:** the client's name in automated messages for confidential roles; any client decision before HR contacts them.

---

## Interviews — who does what (v2, 4 Dec)

**Happy path**
1. **Client** → candidate → **Interview**: how (video / phone / in person), link or address, interviewer, and up to 3 times in IST (9 am–8 pm, at least 3 h ahead) — or "Ask GatiHire to suggest times". Card: *First interview · GatiHire is confirming a time*.
2. **HR** → admin **Client updates** → *Needs action*: "Acme wants a first interview with Ravi — Tue 3 pm · Wed 11 am". **Copy message for candidate** → WhatsApp → candidate picks → **Confirm Wed 11 am**.
3. **Client** gets "Interview confirmed: Ravi · Wed 11 am IST" with a calendar invite. Card: *First interview · Wed 11 am*. Admin interview board gets "Client round 1"; application → Interview.
4. **Day before**: reminder email to the client; HR sees it in *Upcoming interviews* (copyable reminder for the candidate).
5. **After**: Home to-do "How did Ravi's first interview go?" → **Next round** (round 2 request), **Make an offer**, **Not selected** (reason), **Candidate didn't join**, **We couldn't make it**. One feedback chase email after a day if nothing is given.
6. **Offer** → client tells us **Accepted** (+ joining date; application → Hired) or **Declined** (+ reason). HR sees it in Client updates.

**Unhappy paths**
| Case | Client sees | HR sees / does |
|---|---|---|
| Candidate can't make any time | To-do "Ravi can't make those times — pick new ones" + email | Clicks **Candidate can't make any** (+ reason); item reappears when new times arrive |
| Client asked GatiHire to suggest | "GatiHire will suggest times" → then "Pick a time" + email | **Offer times** (1–3) |
| Client reschedules a confirmed interview | "GatiHire is confirming the new time" | Urgent "wants to reschedule" item |
| Client marks not a fit / hold with an interview booked | Warning "This cancels the interview on Wed 11 am" | "Ravi's interview is off — tell the candidate" + copy message → Done |
| Candidate no-show | "Ravi missed it — try again or close" | Urgent "call the candidate" → Done |
| Client no-show | "Pick new times" | "Apologise to the candidate" → Done |
| No feedback 3 days after | To-do stays on Home | "No feedback from client — call them" |
| Time invalid (past, < 3 h, outside 9–8) | Inline reason, can't send | — |
| Undo within 10 min | Request withdrawn; cancelled interviews restored | Item disappears |
| Email to client fails | — | Toast + row says which address failed and why |
