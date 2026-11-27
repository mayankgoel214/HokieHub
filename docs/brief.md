# HokieHub rebuild: the brief

Written 27 November 2026 by Claude while Mayank was away, from the research in `docs/research/`. Every decision here is **proposed** until Mayank confirms it in `docs/decisions.md`.

## 1. The problem

Virginia Tech students already trade a lot: furniture at move-out, subleases every semester, rides home at every break, football tickets every home game. None of it has a home. It happens in Facebook class-year groups, GroupMe chats, Fizz, Facebook Marketplace and r/VirginiaTech (research 01).

What goes wrong:
- **Scams.** VT Police name the unofficial "Class of 20XX" Facebook groups as where scammers work. The FTC reports a $1,000 median loss on rental scams and names Facebook sublet groups used by students. Fake sublet deposits and pay-first ticket sales are the common patterns.
- **No search, no memory.** Posts sink in a group feed within hours. A sublet posted in March is gone by April.
- **No identity.** Anyone can claim to be a student. VTPD warned in August 2026 about scammers using stolen Hokie Passport photos.
- **Rides have no board at all.** Zimride closed its campus networks in 2020, and no live VT ride board turned up.

## 2. The promise

> Sublets, tickets, rides and stuff, only between verified Hokies.

Every person on HokieHub proved they own a `@vt.edu` inbox. The API checks this on every request, which v1 did not.

## 3. Four lanes, ranked by pain

| Lane | What it is | Rule that shapes it |
|---|---|---|
| **Sublets** | Rooms and leases to take over, roommates wanted | Leases run 1 Aug to 31 Jul, so dates are first class. Never pay a deposit before seeing the place: the app says so at the moment it matters. |
| **Tickets** | Student football and basketball tickets, game by game | VT bans selling above face value. The app caps the price at face value and explains the official HokieSports transfer (48 hours to accept). |
| **Rides** | Offering or looking for a ride home or to an airport | Departure time, from, to and seats are the listing. Cost sharing only, shown per seat. |
| **Market** | Items and services: textbooks, furniture, tutoring | Search covers title, description and category (the v1 "bike" bug). |

Shared across all four: one feed, one search, chat with the other student, report and block, and the **VTPD Exchange Zone** (330 Sterrett Drive, video-recorded spots) suggested as the default place to meet.

## 4. What we will not build

- **No payments.** Students pay each other however they like. Holding money brings licensing, fraud and chargebacks for no gain.
- **No anonymous posting.** Fizz already does anonymous. Trust needs names.
- **No AI for its own sake.** AI earns its place in two spots only: drafting a listing from a photo, and search that understands "mini fridge" means "compact refrigerator".

## 5. What makes it a resume project

The engineering is the point, so each piece is something an interviewer can ask about and the repo can answer with a test:
- Java 25 and Spring Boot 4 service with a real domain: four listing kinds, ownership rules, state machines (a sublet is open, pending, taken).
- PostgreSQL with Flyway, full-text plus vector search (pgvector), measured query counts.
- Real-time chat over WebSockets.
- Redis for rate limits and caching, with a stated reason for each cache.
- Testcontainers integration tests, GitHub Actions CI, Docker images.
- Next.js 16 phone-first web app with a design system of its own.

## 6. Open items that need Mayank

- **The name.** "Hokie" is a VT trademark and VT says its marks need written permission on websites (research 01). For a resume project this is fine to keep, but a public launch should ask licensing@vt.edu or rename. Proposed: keep "HokieHub" for now.
- **Accounts.** A new Supabase project, a host for the Java API, a Gemini key for this project. Nothing was created; everything runs locally until he decides.
- **Pushing.** Nothing is pushed. `main` still deploys v1.
