# GatiHire Partners — documentation

employer.gatihire.com is where a client reviews the candidates GatiHire shortlisted for their roles, and decides: interview, offer, reject. It is a separate app from client.gatihire.com (the self-serve product), which it does not touch.

| Doc | What's in it |
|---|---|
| [user-journey.md](user-journey.md) | **Start here.** End-to-end journey of the whole platform — HR and client, step by step, with success and failure states |
| client-contacts-needed.md *(local only — names real clients, not in git)* | Which clients need an email / WhatsApp contact before they can use the portal (from live data) |
| [product.md](product.md) | Who uses it, the journeys, every screen and state, copy rules |
| [architecture.md](architecture.md) | How the pieces fit: admin → database → portal → HR, request flow, caching |
| [data-model.md](data-model.md) | Tables, columns, stage machine, how the admin pipeline stays in sync |
| [auth-and-security.md](auth-and-security.md) | Sign-in codes, sessions, isolation between clients, rate limits, RLS |
| [design-system.md](design-system.md) | Visual language, tokens, components, responsive rules |
| [operations.md](operations.md) | Env, deploy, runbook, troubleshooting, test data hygiene |
| [production-plan.md](production-plan.md) | What v1 lacks for production and scale, and the order we fix it |

Source of the product spec: `PARTNERS_PORTAL_SOLUTION.md` (Partners Portal, 9 Nov 2026). Decisions taken since are recorded in each doc under "Decisions".
