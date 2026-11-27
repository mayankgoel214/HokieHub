# Decisions

Taken on 27 November 2026 while Mayank was away, because he asked for the rebuild to keep moving without questions. Each is **proposed**: Mayank confirms, changes or reverses it. Product calls are his; technical calls were delegated to Claude.

## 1. Start from the ground up, keep v1 as reference
**Proposed.** The rebuild lives on branch `rebuild`, empty at the start. v1 is tagged `v1-final` and checked out read-only at `~/projects/HokieHub-v1`. `main` (and the live Vercel site) is untouched.
**Why:** the same pattern as Tyushan: learn from the old build without inheriting its shape. Nothing is lost and nothing is pushed.

## 2. Four lanes: Sublets, Tickets, Rides, Market
**Proposed.** Ranked by pain in research 01: trusted subleases, face-value ticket handoffs, a ride board for breaks, then buy and sell. Services (tutoring) sit inside Market.
**Why:** v1 covered only buying and selling, which is the one thing Facebook Marketplace already does acceptably. The other three have no good home at VT.
**Gave up:** lost and found, events, housing reviews. Possible later.

## 3. A member is a proven `@vt.edu` inbox, checked by the API on every request
**Proposed, built.** The API refuses a token unless the email is exactly `local@vt.edu` (no subdomains such as `cs.vt.edu`, no lookalikes), the session is not anonymous, and the token's `amr` claim records a method that sent a code or link to the inbox (`otp`, `magiclink`, `email/signup`). Sign in is by emailed code only.
**Why:** v1 claimed verified accounts while anyone could sign up as an address they did not own (research 02).
**Unverified:** the exact `amr` method names Supabase records for email codes and magic links come from Supabase's docs example and its open-source Auth server, not from a live project. The allowed list is config, and the first real sign-in against a Supabase project must confirm it.
**Known gap (review, 27 Nov):** `amr` records how someone signed in, not that the email now in the token was confirmed. If Supabase allowed an email change without confirmation, a person could sign in with Gmail by code and then switch to someone else's `@vt.edu` address. Supabase also writes `otp` for SMS codes. So Plan 2 must (a) set "Confirm email" and "Secure email change" on and the phone provider off, written down as required settings, and (b) add a custom access-token hook that puts a confirmed-email flag in the token, which the API then requires. Until then nothing signs in, so nothing is exposed.
**Gave up:** alumni and other schools' students. `cs.vt.edu` style addresses are refused until someone needs them.

## 4. No money moves through HokieHub
**Proposed.** Prices are shown, payment happens between students.
**Why:** holding money means money-transmitter rules, fraud and chargebacks. The scams in research 01 all start with paying before seeing; the app warns at that moment instead.

## 5. Tickets are capped at face value
**Proposed.** A ticket listing cannot be priced above the face value the seller enters, and the transfer itself happens through the official HokieSports or SeatGeek flow.
**Why:** VT bans resale above face value and can remove ticket privileges (research 01).

## 6. Stack
**Decided by Claude (delegated).**
- API: Java 25, Spring Boot 4.2, Spring Security resource server, Spring Data JPA, Flyway 13, PostgreSQL 17 with pgvector, Redis 7, springdoc 3.2. Integration tests with Testcontainers 2 against the same Postgres image.
- Web: Next.js 16 App Router, TypeScript strict, Tailwind v4, pnpm.
- Identity: Supabase Auth (emailed code), the API verifies its JWT against the project's JWKS.
- Local: Docker Compose for Postgres and Redis. Java builds run in a Java 25 container (`scripts/mvn.sh`), because nothing is installed globally on this Mac.
**Why Java and not Next.js API routes:** a resume project should show a backend with a real domain, and v1 already proved this split works. Spring Boot 4 and Java 25 are the current releases (checked on Maven Central today).
**Hosting:** not decided. Needs Mayank's accounts.

## 7. Name
**Proposed: keep "HokieHub" for now.** "Hokie" is a VT trademark and VT asks for written permission for its marks on websites (research 01). Fine for a portfolio; before any real launch, ask licensing@vt.edu or rename.

## 8. Design: "Ashlar" (Hokie Stone)
**Proposed, built.** Warm stone paper, maroon for anything you read as HokieHub or tap to commit, orange only for time (leaving soon) and the Post button. Bricolage Grotesque for display, Instrument Sans for everything else, both free (OFL). A listing without a photo gets a generated stretch of ashlar wall from its id.
**Why:** of the three directions in `docs/design/01-research-and-directions.md` (Ashlar, Sandman, Drillfield), Ashlar is the most unmistakably Blacksburg with no trademark risk, and warm and calm suits the lanes where strangers must trust each other (sublets, rides). Prototypes of all three are in `docs/design/prototypes/` for comparison.
**Never used:** VT logos, the HokieBird, the VT wordmark, the Pylons or "Ut Prosim". VT's own fonts are not used either, so it never looks like an official university page.
**Not designed yet:** dark mode.

## 9. Browsing is public, everything else needs a member
**Proposed, built.** Anyone can read the feed and a listing. Posting, messaging and changing need a member token. Members' emails are never returned by the API, only a display name.
**Why:** people evaluating the project from outside VT can see it working, and a student can look before signing in. Sublets show an area, never a street address.
**Open:** whether Mayank prefers a members-only feed for privacy. Easy to switch: one line in `SecurityConfig`.
